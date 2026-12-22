import {
  publicUserInfoGuard,
  ssoConnectorMetadataGuard,
  webAuthnAuthenticationOptionsGuard,
} from '@logto/schemas';
import type Router from 'koa-router';
import { z } from 'zod';

import RequestError from '#src/errors/RequestError/index.js';
import {
  assignInteractionResults,
  updateInteractionResult,
} from '#src/libraries/session/interaction.js';
import { buildSsoConnectorMetadata } from '#src/libraries/sign-in-experience/index.js';
import { generateWebAuthnAuthenticationOptions } from '#src/libraries/verification-helpers/webauthn.js';
import koaGuard from '#src/middleware/koa-guard.js';
import { type WithI18nContext } from '#src/middleware/koa-i18next.js';
import { type WithInteractionDetailsContext } from '#src/middleware/koa-interaction-details.js';
import { selectAccountPrompt } from '#src/oidc/interaction-policy.js';
import type TenantContext from '#src/tenants/TenantContext.js';
import assertThat from '#src/utils/assert-that.js';

import { SignInExperienceValidator } from '../classes/libraries/sign-in-experience-validator.js';
import { experienceRoutes } from '../const.js';

const getAccountSelectionSubject = ({
  prompt,
  session,
}: WithInteractionDetailsContext['interactionDetails']) => {
  assertThat(
    prompt.name === selectAccountPrompt && session?.accountId,
    new RequestError({ code: 'session.interaction_not_found', status: 404 })
  );

  return session.accountId;
};

export default function experienceAnonymousRoutes<
  T extends WithInteractionDetailsContext & WithI18nContext,
>(router: Router<unknown, T>, tenantContext: TenantContext) {
  const { libraries, queries, provider } = tenantContext;

  // Single-session account selection for interactive OIDC sign-in (`prompt=select_account`).
  // Logto maintains a single active session per browser (not multi-account concurrent sessions):
  // GET returns that single signed-in account, while POST either continues with it (preserving
  // `auth_time`) or triggers fresh sign-in so another account logs out and replaces the session.
  router.get(
    experienceRoutes.selectAccount,
    koaGuard({ response: publicUserInfoGuard, status: [200, 404] }),
    async (ctx, next) => {
      const accountId = getAccountSelectionSubject(ctx.interactionDetails);
      const user = await queries.users.findUserById(accountId);

      ctx.set('Cache-Control', 'no-store');
      ctx.body = publicUserInfoGuard.parse(user);
      return next();
    }
  );

  router.post(
    experienceRoutes.selectAccount,
    koaGuard({
      body: z.object({ choice: z.enum(['current', 'another']) }),
      response: z.object({ redirectTo: z.string() }),
      status: [200, 400, 404],
    }),
    async (ctx, next) => {
      getAccountSelectionSubject(ctx.interactionDetails);

      // No new credential was verified. A login result would reset the session's auth_time.
      await assignInteractionResults(ctx, provider, {
        [selectAccountPrompt]: ctx.guard.body.choice,
      });
      return next();
    }
  );

  router.get(
    `${experienceRoutes.prefix}/sso-connectors`,
    koaGuard({
      query: z.object({
        email: z.string().email(),
      }),
      status: [200, 400],
      response: z.object({
        connectorIds: z.string().array(),
        connectors: ssoConnectorMetadataGuard.array(),
      }),
    }),
    async (ctx, next) => {
      const { email } = ctx.guard.query;

      assertThat(
        email.split('@')[1],
        new RequestError({ code: 'guard.invalid_input', status: 400, email })
      );

      const signInExperienceValidator = new SignInExperienceValidator(libraries, queries);
      const connectors = await signInExperienceValidator.getEnabledSsoConnectorsByEmail(email);

      ctx.body = {
        connectorIds: connectors.map(({ id }) => id),
        connectors: connectors.map((connector) =>
          buildSsoConnectorMetadata(connector, ctx.locale, true)
        ),
      };

      return next();
    }
  );

  router.post(
    `${experienceRoutes.prefix}/preflight/sign-in-passkey/authentication`,
    koaGuard({
      response: z.object({
        authenticationOptions: webAuthnAuthenticationOptionsGuard,
      }),
      status: [200, 400, 404],
    }),
    async (ctx, next) => {
      const { hostname } = ctx.URL;
      const authenticationOptions = await generateWebAuthnAuthenticationOptions({
        mfaVerifications: [],
        rpId: hostname,
        // Generate discoverable credential options on initiating passkey sign-in. The user
        // will be resolved later by credentialId/rpId on verification.
        allowDiscoverable: true,
      });

      const details = await provider.interactionDetails(ctx.req, ctx.res);
      await updateInteractionResult(ctx, provider, {
        ...details.result,
        signInPasskey: { authenticationOptions },
      });

      ctx.body = {
        authenticationOptions,
      };

      ctx.status = 200;

      return next();
    }
  );
}
