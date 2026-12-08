import {
  InteractionEvent,
  MfaFactor,
  MfaPolicy,
  MfaVerificationCodeEnrollment,
} from '@logto/schemas';
import { assert } from '@silverhand/essentials';
import { authenticator } from 'otplib';

import {
  createUserMfaVerification,
  getUserMfaVerifications,
  updateUserLogtoConfig,
} from '#src/api/admin-user.js';
import api, { baseApi } from '#src/api/api.js';
import type { RedirectResponse } from '#src/api/interaction.js';
import { updateSignInExperience } from '#src/api/sign-in-experience.js';
import type MockClient from '#src/client/index.js';
import { initClient, logoutClient, processSession } from '#src/helpers/client.js';
import { expectRejects } from '#src/helpers/index.js';
import {
  enableAllPasswordSignInMethods,
  enableMandatoryMfaWithTotp,
  resetMfaSettings,
} from '#src/helpers/sign-in-experience.js';
import { generateNewUserProfile, UserApiTest } from '#src/helpers/user.js';

const startLegacyPasswordSignIn = async (username: string, password: string) => {
  const client = await initClient();
  const response = await api.put('interaction', {
    headers: { cookie: client.interactionCookie },
    json: {
      event: InteractionEvent.SignIn,
      identifier: { username, password },
    },
  });
  client.mergeRawCookies(response.headers.getSetCookie());

  return client;
};

const submitLegacyInteraction = async (client: MockClient) => {
  const response = await api.post('interaction/submit', {
    headers: { cookie: client.interactionCookie },
  });
  client.mergeRawCookies(response.headers.getSetCookie());

  return response.json<RedirectResponse>();
};

const completeLegacySignIn = async (client: MockClient, expectedUserId: string) => {
  const { redirectTo } = await submitLegacyInteraction(client);
  const signedInUserId = await processSession(client, redirectTo);
  expect(signedInUserId).toBe(expectedUserId);
  await logoutClient(client);
};

const expectEmailFactorRequired = async (client: MockClient) =>
  expectRejects<{ availableFactors: MfaFactor[] }>(submitLegacyInteraction(client), {
    code: 'session.mfa.require_mfa_verification',
    status: 403,
    expectData: (data) => {
      expect(data.availableFactors).toEqual([MfaFactor.EmailVerificationCode]);
    },
  });

const verifyTotp = async (client: MockClient, secret: string) =>
  api.put('interaction/mfa', {
    headers: { cookie: client.interactionCookie },
    json: { type: MfaFactor.TOTP, code: authenticator.generate(secret) },
  });

const resumeUnfinishedInteraction = async (client: MockClient) => {
  const uid = client.parsedCookies.get('_interaction_resume');
  assert(uid, new Error('Missing interaction resume cookie'));

  const path = `oidc/auth/${uid}`;
  const response = await baseApi.get(path, {
    headers: { cookie: client.getCookieHeader(`/${path}`) },
    redirect: 'manual',
    throwHttpErrors: false,
  });
  expect(response.status).toBe(303);
  client.mergeRawCookies(response.headers.getSetCookie());
};

const expectTotpRequired = async (client: MockClient) =>
  expectRejects<{ availableFactors: MfaFactor[] }>(submitLegacyInteraction(client), {
    code: 'session.mfa.require_mfa_verification',
    status: 403,
    expectData: (data) => {
      expect(data.availableFactors).toEqual([MfaFactor.TOTP]);
    },
  });

const getFactorTypes = async (userId: string) => {
  const mfaVerifications = await getUserMfaVerifications(userId);

  return mfaVerifications.map(({ type }) => type);
};

describe('legacy interaction MFA smoke test', () => {
  const userApi = new UserApiTest();

  beforeAll(async () => {
    await enableAllPasswordSignInMethods();
    await updateSignInExperience({
      mfa: {
        factors: [MfaFactor.TOTP, MfaFactor.BackupCode],
        policy: MfaPolicy.PromptAtSignInAndSignUp,
      },
    });
  });

  afterAll(async () => {
    await resetMfaSettings();
    await userApi.cleanUp();
  });

  it('should skip MFA binding under an optional policy and not prompt on the next sign-in', async () => {
    const { username, password } = generateNewUserProfile({ username: true, password: true });
    const user = await userApi.create({ username, password });

    const skipClient = await startLegacyPasswordSignIn(username, password);

    await expectRejects<{ skippable?: boolean }>(submitLegacyInteraction(skipClient), {
      code: 'user.missing_mfa',
      status: 422,
      expectData: (data) => {
        expect(data.skippable).toBe(true);
      },
    });

    await api.put('interaction/mfa-skipped', {
      headers: { cookie: skipClient.interactionCookie },
      json: { mfaSkipped: true },
    });

    await completeLegacySignIn(skipClient, user.id);

    const nextClient = await startLegacyPasswordSignIn(username, password);
    await completeLegacySignIn(nextClient, user.id);
  });

  it('should bind TOTP and backup codes, then sign in with TOTP and a backup code', async () => {
    const { username, password } = generateNewUserProfile({ username: true, password: true });
    const user = await userApi.create({ username, password });

    const bindClient = await startLegacyPasswordSignIn(username, password);

    await expectRejects(submitLegacyInteraction(bindClient), {
      code: 'user.missing_mfa',
      status: 422,
    });

    const { secret, secretQrCode } = await api
      .post('interaction/verification/totp', {
        headers: { cookie: bindClient.interactionCookie },
      })
      .json<{ secret: string; secretQrCode: string }>();

    expect(secret).toBeTruthy();
    expect(secretQrCode).toBeTruthy();

    await api.post('interaction/bind-mfa', {
      headers: { cookie: bindClient.interactionCookie },
      json: {
        type: MfaFactor.TOTP,
        code: authenticator.generate(secret),
      },
    });

    const { codes: backupCodes } = await expectRejects<{ codes: string[] }>(
      submitLegacyInteraction(bindClient),
      {
        code: 'session.mfa.backup_code_required',
        status: 400,
        expectData: (data) => {
          expect(data.codes.length).toBeGreaterThan(0);
        },
      }
    );

    await api.post('interaction/bind-mfa', {
      headers: { cookie: bindClient.interactionCookie },
      json: {
        type: MfaFactor.BackupCode,
      },
    });

    await completeLegacySignIn(bindClient, user.id);

    const totpClient = await startLegacyPasswordSignIn(username, password);

    await expectRejects<{ availableFactors: MfaFactor[] }>(submitLegacyInteraction(totpClient), {
      code: 'session.mfa.require_mfa_verification',
      status: 403,
      expectData: (data) => {
        expect(data.availableFactors).toEqual([MfaFactor.TOTP, MfaFactor.BackupCode]);
      },
    });

    await api.put('interaction/mfa', {
      headers: { cookie: totpClient.interactionCookie },
      json: {
        type: MfaFactor.TOTP,
        code: authenticator.generate(secret),
      },
    });

    await completeLegacySignIn(totpClient, user.id);

    const backupCodeClient = await startLegacyPasswordSignIn(username, password);

    await expectRejects<{ availableFactors: MfaFactor[] }>(
      submitLegacyInteraction(backupCodeClient),
      {
        code: 'session.mfa.require_mfa_verification',
        status: 403,
      }
    );

    const backupCode = backupCodes[0];
    assert(backupCode, new Error('Missing generated backup code'));

    await api.put('interaction/mfa', {
      headers: { cookie: backupCodeClient.interactionCookie },
      json: {
        type: MfaFactor.BackupCode,
        code: backupCode,
      },
    });

    await completeLegacySignIn(backupCodeClient, user.id);
  });
});

describe('legacy interaction with email verification code MFA', () => {
  const userApi = new UserApiTest();
  const emailFactorUsers = [
    {
      name: 'a stored email factor',
      verificationCodeEnrollment: MfaVerificationCodeEnrollment.Explicit,
    },
    {
      name: 'only a primary email',
      verificationCodeEnrollment: MfaVerificationCodeEnrollment.Implicit,
    },
  ];

  beforeAll(async () => {
    await enableAllPasswordSignInMethods();
  });

  afterAll(async () => {
    await resetMfaSettings();
    await userApi.cleanUp();
  });

  const startSignInWithEmailFactor = async (
    policy: MfaPolicy,
    verificationCodeEnrollment: MfaVerificationCodeEnrollment
  ) => {
    await updateSignInExperience({
      mfa: {
        factors: [MfaFactor.TOTP, MfaFactor.EmailVerificationCode],
        policy,
        verificationCodeEnrollment,
      },
    });
    const { username, password, primaryEmail } = generateNewUserProfile({
      username: true,
      password: true,
      primaryEmail: true,
    });
    const user = await userApi.create({ username, password, primaryEmail });

    if (verificationCodeEnrollment === MfaVerificationCodeEnrollment.Explicit) {
      await createUserMfaVerification(user.id, MfaFactor.EmailVerificationCode);
    }

    return startLegacyPasswordSignIn(username, password);
  };

  it.each(emailFactorUsers)(
    'should refuse a user with $name under an optional policy',
    async ({ verificationCodeEnrollment }) => {
      const client = await startSignInWithEmailFactor(
        MfaPolicy.PromptAtSignInAndSignUp,
        verificationCodeEnrollment
      );
      await expectEmailFactorRequired(client);

      await api.put('interaction/mfa-skipped', {
        headers: { cookie: client.interactionCookie },
        json: { mfaSkipped: true },
      });
      await expectEmailFactorRequired(client);
    }
  );

  it.each(emailFactorUsers)(
    'should refuse a user with $name under a mandatory policy',
    async ({ verificationCodeEnrollment }) => {
      const client = await startSignInWithEmailFactor(
        MfaPolicy.Mandatory,
        verificationCodeEnrollment
      );
      await expectEmailFactorRequired(client);
    }
  );
});

describe('legacy interaction MFA binding for users who skip MFA on sign-in', () => {
  const userApi = new UserApiTest();

  beforeAll(async () => {
    await enableAllPasswordSignInMethods();
  });

  afterAll(async () => {
    await resetMfaSettings();
    await userApi.cleanUp();
  });

  const createUserWithFactor = async (type: MfaFactor) => {
    const { username, password, primaryEmail } = generateNewUserProfile({
      username: true,
      password: true,
      primaryEmail: true,
    });
    const user = await userApi.create({ username, password, primaryEmail });
    const factor = await createUserMfaVerification(user.id, type);
    await updateUserLogtoConfig(user.id, { mfa: { skipMfaOnSignIn: true }, passkeySignIn: {} });

    return { user, username, password, factor };
  };

  it('should require MFA to bind backup codes but not on the next sign-in', async () => {
    await updateSignInExperience({
      mfa: {
        factors: [MfaFactor.TOTP, MfaFactor.BackupCode],
        policy: MfaPolicy.PromptAtSignInAndSignUp,
      },
    });
    const { user, username, password, factor } = await createUserWithFactor(MfaFactor.TOTP);
    assert(factor.type === MfaFactor.TOTP, new Error('Unexpected MFA factor type'));

    const bindClient = await startLegacyPasswordSignIn(username, password);

    await expectRejects(submitLegacyInteraction(bindClient), {
      code: 'session.mfa.backup_code_required',
      status: 400,
    });

    await api.post('interaction/bind-mfa', {
      headers: { cookie: bindClient.interactionCookie },
      json: { type: MfaFactor.BackupCode },
    });

    await expectRejects<{ availableFactors: MfaFactor[] }>(submitLegacyInteraction(bindClient), {
      code: 'session.mfa.require_mfa_verification',
      status: 403,
      expectData: (data) => {
        expect(data.availableFactors).toEqual([MfaFactor.TOTP]);
      },
    });
    expect(await getFactorTypes(user.id)).toEqual([MfaFactor.TOTP]);

    await api.put('interaction/mfa', {
      headers: { cookie: bindClient.interactionCookie },
      json: { type: MfaFactor.TOTP, code: authenticator.generate(factor.secret) },
    });

    await completeLegacySignIn(bindClient, user.id);
    expect(await getFactorTypes(user.id)).toEqual([MfaFactor.TOTP, MfaFactor.BackupCode]);

    const nextClient = await startLegacyPasswordSignIn(username, password);
    await completeLegacySignIn(nextClient, user.id);
  });

  it('should require MFA when the new factor was bound before identifying the user', async () => {
    await updateSignInExperience({
      mfa: {
        factors: [MfaFactor.TOTP, MfaFactor.EmailVerificationCode],
        policy: MfaPolicy.PromptAtSignInAndSignUp,
        verificationCodeEnrollment: MfaVerificationCodeEnrollment.Explicit,
      },
    });
    const { user, username, password } = await createUserWithFactor(
      MfaFactor.EmailVerificationCode
    );

    // MFA verification is skipped when nothing is bound
    const skipClient = await startLegacyPasswordSignIn(username, password);
    await expectRejects(submitLegacyInteraction(skipClient), {
      code: 'user.missing_mfa',
      status: 422,
    });

    const client = await initClient();
    const response = await api.put('interaction', {
      headers: { cookie: client.interactionCookie },
      json: { event: InteractionEvent.Register },
    });
    client.mergeRawCookies(response.headers.getSetCookie());
    const headers = { cookie: client.interactionCookie };

    const { secret } = await api
      .post('interaction/verification/totp', { headers })
      .json<{ secret: string }>();
    await api.post('interaction/bind-mfa', {
      headers,
      json: { type: MfaFactor.TOTP, code: authenticator.generate(secret) },
    });

    await api.put('interaction/event', { headers, json: { event: InteractionEvent.SignIn } });
    await api.patch('interaction/identifiers', { headers, json: { username, password } });

    await expectEmailFactorRequired(client);
    expect(await getFactorTypes(user.id)).toEqual([MfaFactor.EmailVerificationCode]);
  });
});

describe('legacy interaction MFA when the signing-in user changes', () => {
  const userApi = new UserApiTest();

  beforeAll(async () => {
    await enableAllPasswordSignInMethods();
    await enableMandatoryMfaWithTotp();
  });

  afterAll(async () => {
    await resetMfaSettings();
    await userApi.cleanUp();
  });

  const createUserWithTotp = async () => {
    const { username, password } = generateNewUserProfile({ username: true, password: true });
    const { id } = await userApi.create({ username, password });
    const factor = await createUserMfaVerification(id, MfaFactor.TOTP);
    assert(factor.type === MfaFactor.TOTP, new Error('Unexpected MFA factor type'));

    return { id, username, password, secret: factor.secret };
  };

  it('should require a factor of the user who signs in', async () => {
    const previousUser = await createUserWithTotp();
    const user = await createUserWithTotp();

    const client = await startLegacyPasswordSignIn(previousUser.username, previousUser.password);
    await verifyTotp(client, previousUser.secret);
    await resumeUnfinishedInteraction(client);

    await api.put('interaction', {
      headers: { cookie: client.interactionCookie },
      json: {
        event: InteractionEvent.SignIn,
        identifier: { username: user.username, password: user.password },
      },
    });
    await expectTotpRequired(client);

    // Any update that merges with the earlier interaction result
    await api.patch('interaction/profile', {
      headers: { cookie: client.interactionCookie },
      json: {},
    });
    await expectTotpRequired(client);

    await verifyTotp(client, user.secret);
    await completeLegacySignIn(client, user.id);
  });
});
