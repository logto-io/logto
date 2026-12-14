import assert from 'node:assert';

import {
  demoAppApplicationId,
  LogResult,
  providerToken,
  type SignInIdentifier,
} from '@logto/schemas';
import { type KyInstance } from 'ky';

import { getAuditLogs } from '#src/api/logs.js';
import { updateIdentities } from '#src/api/my-account.js';
import { updateSignInExperience } from '#src/api/sign-in-experience.js';
import {
  createSocialVerificationRecord,
  createVerificationRecordByPassword,
  verifySocialAuthorization,
} from '#src/api/verification-record.js';
import { isDevFeaturesEnabled } from '#src/constants.js';

export const expectAccountTokenAuditLogs = async (userId: string, target: string) => {
  const rows = await getAuditLogs(
    new URLSearchParams({ userId, logKey: 'ProviderToken.Retrieve' })
  );
  if (!isDevFeaturesEnabled) {
    expect(rows).toHaveLength(0);
    return;
  }
  expect(rows).toHaveLength(3);
  expect(rows.filter(({ payload }) => payload.method === 'GET')).toHaveLength(2);
  expect(rows.filter(({ payload }) => payload.method === 'PUT')).toHaveLength(1);
  for (const { payload } of rows) {
    expect(payload).toMatchObject({
      userId,
      applicationId: demoAppApplicationId,
      api: 'account',
      target,
      result: 'Success',
    });
  }
};

export const expectManagementTokenAuditLogs = async (applicationId: string) => {
  await Promise.all(
    Object.values(providerToken.Type).map(async (event) => {
      const logKey = `${providerToken.prefix}.${event}`;
      const rows = await getAuditLogs(new URLSearchParams({ applicationId, logKey }));
      const entry = rows.find(({ payload }) => payload.result === LogResult.Success);
      assert(entry, 'expected ' + logKey + ' in the paginated audit log');
      const cursorRows = await getAuditLogs(
        new URLSearchParams({
          pagination: 'cursor',
          start_time: String(entry.createdAt),
          end_time: String(entry.createdAt),
        })
      );
      expect(cursorRows.map(({ id }) => id)).toContain(entry.id);
    })
  );
};

export const socialVerificationState = 'fake_state';
export const socialVerificationRedirectUri = 'http://localhost:3000/redirect';
export const socialVerificationAuthorizationCode = 'fake_code';

export const linkSocialIdentity = async (
  api: KyInstance,
  password: string,
  socialConnectorId: string
) => {
  const verificationRecordId = await createVerificationRecordByPassword(api, password);

  const { verificationRecordId: newVerificationRecordId } = await createSocialVerificationRecord(
    api,
    socialConnectorId,
    socialVerificationState,
    socialVerificationRedirectUri
  );

  await verifySocialAuthorization(api, newVerificationRecordId, {
    code: socialVerificationAuthorizationCode,
  });
  await updateIdentities(api, verificationRecordId, newVerificationRecordId);

  return { verificationRecordId, newVerificationRecordId };
};

export const updateOnlyAvailableIdentifierSignInMethod = async ({
  identifier,
  password,
  verificationCode,
  isPasswordPrimary,
  socialConnectorTarget,
}: {
  identifier: SignInIdentifier;
  password: boolean;
  verificationCode: boolean;
  isPasswordPrimary: boolean;
  socialConnectorTarget: string;
}) =>
  updateSignInExperience({
    signIn: {
      methods: [{ identifier, password, verificationCode, isPasswordPrimary }],
    },
    socialSignInConnectorTargets: [socialConnectorTarget],
  });
