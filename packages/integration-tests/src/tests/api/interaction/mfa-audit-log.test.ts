import { InteractionEvent, MfaFactor } from '@logto/schemas';
import { generateStandardId } from '@logto/shared';
import { assert } from '@silverhand/essentials';
import { authenticator } from 'otplib';

import { createUserMfaVerification } from '#src/api/admin-user.js';
import api from '#src/api/api.js';
import { getAuditLogs } from '#src/api/logs.js';
import { initClient } from '#src/helpers/client.js';
import { expectRejects } from '#src/helpers/index.js';
import {
  enableAllPasswordSignInMethods,
  enableMandatoryMfaWithTotpAndBackupCode,
  resetMfaSettings,
} from '#src/helpers/sign-in-experience.js';
import { generateNewUserProfile, UserApiTest } from '#src/helpers/user.js';

describe('legacy interaction MFA audit logs', () => {
  const userApi = new UserApiTest();

  beforeAll(async () => {
    await enableAllPasswordSignInMethods();
    await enableMandatoryMfaWithTotpAndBackupCode();
  });

  afterAll(async () => {
    await resetMfaSettings();
    await userApi.cleanUp();
  });

  it('should mask new backup codes but return them to the client', async () => {
    const { username, password } = generateNewUserProfile({ username: true, password: true });
    const { id } = await userApi.create({ username, password });
    const totp = await createUserMfaVerification(id, MfaFactor.TOTP);
    assert(totp.type === MfaFactor.TOTP, new Error('Expected a TOTP factor'));

    const client = await initClient();
    const userAgent = `backup-code-required-test-${generateStandardId()}`;
    const headers = { cookie: client.interactionCookie, 'user-agent': userAgent };

    await api.put('interaction', {
      headers,
      json: { event: InteractionEvent.SignIn, identifier: { username, password } },
    });
    await api.put('interaction/mfa', {
      headers,
      json: { type: MfaFactor.TOTP, code: authenticator.generate(totp.secret) },
    });

    const code = 'session.mfa.backup_code_required';
    const { codes } = await expectRejects<{ codes: string[] }>(
      api.post('interaction/submit', { headers }),
      { code, status: 400 }
    );
    expect(codes).toHaveLength(10);

    const logs = await getAuditLogs(new URLSearchParams({ logKey: 'Interaction.SignIn.Submit' }));
    const log = logs.find(({ payload }) => payload.userAgent === userAgent);
    expect(log?.payload.error).toMatchObject({ code, data: { codes: '******' } });
  });
});
