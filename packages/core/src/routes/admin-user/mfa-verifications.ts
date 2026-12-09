import {
  AdditionalIdentifier,
  isVerificationCodeMfaFactor,
  ManagementApiScope,
  MfaFactor,
  PredefinedScope,
  SentinelActivityAction,
} from '@logto/schemas';
import { getUserDisplayName } from '@logto/shared';
import { yes } from '@silverhand/essentials';
import { authenticator } from 'otplib';
import qrcode from 'qrcode';
import { object, string, z } from 'zod';

import RequestError from '#src/errors/RequestError/index.js';
import {
  generateBackupCodes,
  validateBackupCodes,
} from '#src/libraries/verification-helpers/backup-code-validation.js';
import {
  generateTotpSecret,
  validateTotpSecret,
} from '#src/libraries/verification-helpers/totp-validation.js';
import { verifyUserTotpCode } from '#src/libraries/verification-helpers/totp-verification.js';
import koaGuard from '#src/middleware/koa-guard.js';
import koaManagementApiPermission from '#src/middleware/koa-management-api-permission.js';
import assertThat from '#src/utils/assert-that.js';
import {
  adminUserMfaVerificationResponseGuard,
  createVerificationCodeMfaVerification,
  transpileUserMfaVerifications,
} from '#src/utils/user.js';

import { withSentinel } from '../experience/classes/libraries/sentinel-guard.js';
import type { ManagementApiRouter, RouterInitArgs } from '../types.js';

export default function adminUserMfaVerificationsRoutes<T extends ManagementApiRouter>(
  ...args: RouterInitArgs<T>
) {
  const [
    router,
    {
      queries,
      libraries: {
        users: { addUserMfaVerification },
      },
      sentinel,
    },
  ] = args;
  const {
    users: { findUserById, updateUserById },
  } = queries;

  router.get(
    '/users/:userId/mfa-verifications',
    koaManagementApiPermission(ManagementApiScope.ReadUsers),
    koaGuard({
      params: object({ userId: string() }),
      query: object({ includeWebAuthnCredentials: string().optional() }),
      response: adminUserMfaVerificationResponseGuard,
      status: [200, 404],
    }),
    async (ctx, next) => {
      const {
        params: { userId },
        query: { includeWebAuthnCredentials },
      } = ctx.guard;
      const user = await findUserById(userId);
      ctx.body = transpileUserMfaVerifications(user.mfaVerifications, {
        includeWebAuthnCredentials:
          yes(includeWebAuthnCredentials) && ctx.auth.scopes.has(PredefinedScope.All),
      });
      return next();
    }
  );

  const createdVerificationCodeMfa = { id: z.string(), createdAt: z.string() };

  router.post(
    '/users/:userId/mfa-verifications',
    koaGuard({
      params: object({ userId: string() }),
      body: z.discriminatedUnion('type', [
        z.object({
          type: z.literal(MfaFactor.TOTP),
          secret: z.string().optional(),
        }),
        z.object({
          type: z.literal(MfaFactor.BackupCode),
          codes: z.string().array().optional(),
        }),
        z.object({ type: z.literal(MfaFactor.EmailVerificationCode) }),
        z.object({ type: z.literal(MfaFactor.PhoneVerificationCode) }),
      ]),
      response: z.discriminatedUnion('type', [
        z.object({
          type: z.literal(MfaFactor.TOTP),
          secret: z.string(),
          secretQrCode: z.string(),
        }),
        z.object({
          type: z.literal(MfaFactor.BackupCode),
          codes: z.string().array(),
        }),
        z.object({
          type: z.literal(MfaFactor.EmailVerificationCode),
          ...createdVerificationCodeMfa,
        }),
        z.object({
          type: z.literal(MfaFactor.PhoneVerificationCode),
          ...createdVerificationCodeMfa,
        }),
      ]),
      status: [200, 404, 422],
    }),
    async (ctx, next) => {
      const user = await findUserById(ctx.guard.params.userId);
      const { id, mfaVerifications, username, primaryEmail, primaryPhone, name } = user;

      const { type } = ctx.guard.body;

      if (type === MfaFactor.EmailVerificationCode || type === MfaFactor.PhoneVerificationCode) {
        const verification = createVerificationCodeMfaVerification(user, type);
        await updateUserById(id, { mfaVerifications: [...mfaVerifications, verification] });
        ctx.body = verification;
        return next();
      }

      if (type === MfaFactor.TOTP) {
        // A user can only bind one TOTP factor
        assertThat(
          mfaVerifications.every(({ type }) => type !== MfaFactor.TOTP),
          new RequestError({
            code: 'user.totp_already_in_use',
            status: 422,
          })
        );

        if (ctx.guard.body.secret) {
          assertThat(
            validateTotpSecret(ctx.guard.body.secret),
            new RequestError({
              code: 'user.totp_secret_invalid',
              status: 422,
            })
          );
        }

        const secret = ctx.guard.body.secret ?? generateTotpSecret();
        const service = ctx.URL.hostname;
        const user = getUserDisplayName({ username, primaryEmail, primaryPhone, name });
        const keyUri = authenticator.keyuri(user ?? 'Unnamed User', service, secret);
        await addUserMfaVerification(id, { type: MfaFactor.TOTP, secret });
        ctx.body = {
          type: MfaFactor.TOTP,
          secret,
          secretQrCode: await qrcode.toDataURL(keyUri),
        };
        return next();
      }

      // A user can only bind one available backup code factor
      assertThat(
        mfaVerifications.every(
          (verification) =>
            verification.type !== MfaFactor.BackupCode ||
            verification.codes.every(({ usedAt }) => usedAt)
        ),
        new RequestError({
          code: 'user.backup_code_already_in_use',
          status: 422,
        })
      );
      assertThat(
        mfaVerifications.some(
          ({ type }) => type !== MfaFactor.BackupCode && !isVerificationCodeMfaFactor(type)
        ),
        new RequestError({
          code: 'session.mfa.backup_code_can_not_be_alone',
          status: 422,
        })
      );
      if (ctx.guard.body.codes) {
        assertThat(
          validateBackupCodes(ctx.guard.body.codes),
          new RequestError({
            code: 'user.wrong_backup_code_format',
            status: 422,
          })
        );
      }
      const codes = ctx.guard.body.codes ?? generateBackupCodes();
      await addUserMfaVerification(id, { type: MfaFactor.BackupCode, codes });
      ctx.body = { codes, type: MfaFactor.BackupCode };
      return next();
    }
  );

  router.post(
    '/users/:userId/mfa-verifications/totp/verify',
    koaGuard({
      params: object({ userId: string() }),
      body: object({ code: string().min(1) }),
      status: [204, 400, 404],
    }),
    async (ctx, next) => {
      const {
        params: { userId },
        body: { code },
      } = ctx.guard;

      const { id, mfaVerifications } = await findUserById(userId);

      await withSentinel(
        {
          ctx,
          sentinel,
          queries,
          action: SentinelActivityAction.MfaTotp,
          identifier: {
            type: AdditionalIdentifier.UserId,
            value: id,
          },
          payload: {
            callerType: ctx.auth.type,
            callerId: ctx.auth.id,
          },
        },
        verifyUserTotpCode({
          queries,
          userId: id,
          mfaVerifications,
          code,
        })
      );

      ctx.status = 204;

      return next();
    }
  );

  router.delete(
    '/users/:userId/mfa-verifications/:verificationId',
    koaGuard({
      params: object({ userId: string(), verificationId: string() }),
      status: [204, 404],
    }),
    async (ctx, next) => {
      const {
        params: { userId, verificationId },
      } = ctx.guard;

      const { mfaVerifications } = await findUserById(userId);

      const verification = mfaVerifications.find(({ id }) => id === verificationId);

      if (!verification) {
        throw new RequestError({
          code: 'entity.not_found',
          status: 404,
        });
      }

      await updateUserById(userId, {
        mfaVerifications: mfaVerifications.filter(({ id }) => id !== verification.id),
      });

      ctx.status = 204;

      return next();
    }
  );
}
