/* eslint-disable max-lines -- Action scenarios share the gated Action helper and fixtures. */
import { createServer } from 'node:http';

import {
  LogtoActionKey,
  MfaFactor,
  SignInIdentifier,
  UsersPasswordEncryptionMethod,
} from '@logto/schemas';
import { assert, trySafe } from '@silverhand/essentials';
import { authenticator } from 'otplib';

import {
  createUserMfaVerification,
  deleteUser,
  getUser,
  getUserMfaVerifications,
  updateUserPassword,
} from '#src/api/admin-user.js';
import { deleteAction, updateAction, upsertAction } from '#src/api/logto-config.js';
import { initExperienceClient, logoutClient, processSession } from '#src/helpers/client.js';
import {
  identifyUserWithUsernamePassword,
  signInWithPassword,
} from '#src/helpers/experience/index.js';
import {
  successfullyCreateAndVerifyTotp,
  successfullyVerifyTotp,
} from '#src/helpers/experience/totp-verification.js';
import { createUserByAdmin, expectRejects } from '#src/helpers/index.js';
import {
  enableAllPasswordSignInMethods,
  enableMandatoryMfaWithTotp,
  resetMfaSettings,
} from '#src/helpers/sign-in-experience.js';
import { UserApiTest } from '#src/helpers/user.js';
import { generatePassword, generateUsername } from '#src/utils.js';

const actionKey = LogtoActionKey.PostFirstFactorVerification;
const webhookHost = process.env.WEBHOOK_HOST_FOR_APP ?? '127.0.0.1';

const createActionGate = async () => {
  // eslint-disable-next-line no-use-extend-native/no-use-extend-native -- `Promise.withResolvers` is standard since ES2024.
  const release = Promise.withResolvers<void>();
  const server = createServer((_request, response) => {
    void (async () => {
      await release.promise;
      response.writeHead(200);
      response.end('ok');
    })();
  });

  await new Promise<void>((resolve) => {
    server.listen(0, resolve);
  });

  const address = server.address();
  assert(address && typeof address !== 'string', new Error('Missing action gate address'));

  const waitForRequests = async (count: number) => {
    await new Promise<void>((resolve) => {
      const watchNext = (remaining: number) => {
        if (remaining === 0) {
          resolve();
          return;
        }

        server.once('request', () => {
          watchNext(remaining - 1);
        });
      };

      watchNext(count);
    });
  };

  return {
    endpoint: `http://${webhookHost}:${address.port}`,
    waitForRequests,
    release: () => {
      release.resolve();
    },
    close: async () => {
      release.resolve();
      await new Promise<void>((resolve) => {
        server.close(() => {
          resolve();
        });
      });
    },
  };
};

const gatedUpdateUserScript = (endpoint: string, onlyIfNoPassword: boolean) => `
  const runAction = async ({ event }) => {
    if (!event.user) {
      return;
    }

    await fetch(${JSON.stringify(endpoint)});

    return {
      action: 'updateUser',
      user: {
        name: 'Migrated From Legacy',
        customData: { legacySynced: true },
        profile: { nickname: 'legacy-synced' },
      },
      passwordVerified: true,
      ${onlyIfNoPassword ? 'onlyIfNoPassword: true,' : ''}
    };
  };
`;

/**
 * Accepts unknown identifiers (user not found locally) and provisions a new user with profile,
 * custom data, and the submitted password.
 */
const createUserScript = `
const runAction = ({ event }) => {
  if (event.user) {
    return;
  }

  return {
    action: 'createUser',
    user: {
      name: 'Migrated User',
      customData: { legacyId: 'legacy-001', migratedBy: 'p1-action' },
      profile: { nickname: 'legacy-nick', website: 'https://legacy.example.com' },
    },
    passwordVerified: true,
  };
};
`;

/**
 * Treats the submitted password as verified by the legacy system for existing users and
 * resynchronizes profile, custom data, and password.
 */
const updateUserScript = `
const runAction = ({ event }) => {
  if (!event.user) {
    return;
  }

  return {
    action: 'updateUser',
    user: {
      name: 'Synced From Legacy',
      customData: { legacySynced: true },
      profile: { nickname: 'legacy-synced-nick' },
    },
    passwordVerified: true,
  };
};
`;

describe('action: post first factor verification', () => {
  const userApi = new UserApiTest();

  beforeAll(async () => {
    await enableAllPasswordSignInMethods({
      identifiers: [SignInIdentifier.Username],
      password: true,
      verify: false,
    });
  });

  afterEach(async () => {
    await trySafe(deleteAction(actionKey));
    await userApi.cleanUp();
    await resetMfaSettings();
  });

  it('should create a user for an unknown identifier accepted by the action', async () => {
    await upsertAction(actionKey, { script: createUserScript, enabled: true });

    const username = generateUsername();
    const password = generatePassword();

    const client = await initExperienceClient();
    await identifyUserWithUsernamePassword(client, username, password);
    const { redirectTo } = await client.submitInteraction();
    const userId = await processSession(client, redirectTo);
    await logoutClient(client);

    const user = await getUser(userId);
    expect(user.username).toBe(username);
    expect(user.name).toBe('Migrated User');
    expect(user.customData).toMatchObject({ legacyId: 'legacy-001', migratedBy: 'p1-action' });
    expect(user.profile).toMatchObject({
      nickname: 'legacy-nick',
      website: 'https://legacy.example.com',
    });

    await deleteUser(userId);
  });

  it('should not issue tokens until MFA succeeds for an action-created user', async () => {
    await enableMandatoryMfaWithTotp();
    await upsertAction(actionKey, { script: createUserScript, enabled: true });

    const username = generateUsername();
    const password = generatePassword();

    const client = await initExperienceClient();
    await identifyUserWithUsernamePassword(client, username, password);

    await expectRejects(client.submitInteraction(), {
      code: 'user.missing_mfa',
      status: 422,
    });
    await expect(client.isAuthenticated()).resolves.toBe(false);

    const totpVerificationId = await successfullyCreateAndVerifyTotp(client);
    await client.bindMfa(MfaFactor.TOTP, totpVerificationId);

    const { redirectTo } = await client.submitInteraction();
    const userId = await processSession(client, redirectTo);
    await logoutClient(client);

    const user = await getUser(userId);
    expect(user.username).toBe(username);
    expect(user.customData).toMatchObject({ legacyId: 'legacy-001', migratedBy: 'p1-action' });

    const mfaVerifications = await getUserMfaVerifications(userId);
    expect(mfaVerifications.some(({ type }) => type === MfaFactor.TOTP)).toBe(true);

    await deleteUser(userId);
  });

  it('should update profile and password for an existing user whose local password fails', async () => {
    await upsertAction(actionKey, { script: updateUserScript, enabled: true });

    const username = generateUsername();
    const localPassword = generatePassword();
    const legacyPassword = generatePassword();
    const user = await userApi.create({ username, password: localPassword });

    const client = await initExperienceClient();
    await identifyUserWithUsernamePassword(client, username, legacyPassword);
    const { redirectTo } = await client.submitInteraction();
    const userId = await processSession(client, redirectTo);
    await logoutClient(client);

    expect(userId).toBe(user.id);

    const updated = await getUser(user.id, { includePasswordHash: true });
    expect(updated.name).toBe('Synced From Legacy');
    expect(updated.customData).toMatchObject({ legacySynced: true });
    expect(updated.profile).toMatchObject({ nickname: 'legacy-synced-nick' });
    // The legacy password was persisted as a fresh local credential.
    expect(updated.passwordAlgorithm).toBe(UsersPasswordEncryptionMethod.Argon2i);
    expect(updated.passwordDigest).toBeTruthy();
  });

  it('should store the migrated password with Argon2i and sign in locally once the action is disabled', async () => {
    await upsertAction(actionKey, { script: updateUserScript, enabled: true });

    const username = generateUsername();
    const localPassword = generatePassword();
    const legacyPassword = generatePassword();
    const user = await userApi.create({ username, password: localPassword });

    // Migrate the password through the action.
    const client = await initExperienceClient();
    await identifyUserWithUsernamePassword(client, username, legacyPassword);
    const { redirectTo } = await client.submitInteraction();
    await processSession(client, redirectTo);
    await logoutClient(client);

    const migrated = await getUser(user.id, { includePasswordHash: true });
    expect(migrated.passwordAlgorithm).toBe(UsersPasswordEncryptionMethod.Argon2i);
    expect(migrated.passwordDigest).toBeTruthy();

    // Disable the action and poison the script: if it were invoked again, the user would be renamed.
    await updateAction(actionKey, {
      enabled: false,
      script: `
        const runAction = () => ({
          action: 'updateUser',
          user: { name: 'Action Was Invoked' },
          passwordVerified: true,
        });
      `,
    });

    // The next sign-in succeeds through local password verification.
    const reloginClient = await initExperienceClient();
    await identifyUserWithUsernamePassword(reloginClient, username, legacyPassword);
    const { redirectTo: reloginRedirectTo } = await reloginClient.submitInteraction();
    await processSession(reloginClient, reloginRedirectTo);
    await logoutClient(reloginClient);

    const afterRelogin = await getUser(user.id);
    expect(afterRelogin.name).toBe('Synced From Legacy');
  });

  it('should complete MFA for an existing user with seeded TOTP after action password sync', async () => {
    await enableMandatoryMfaWithTotp();
    await upsertAction(actionKey, { script: updateUserScript, enabled: true });

    const username = generateUsername();
    const localPassword = generatePassword();
    const legacyPassword = generatePassword();
    const user = await userApi.create({ username, password: localPassword });
    const mfa = await createUserMfaVerification(user.id, MfaFactor.TOTP);

    if (mfa.type !== MfaFactor.TOTP) {
      throw new Error('unexpected mfa type');
    }

    const client = await initExperienceClient();
    await identifyUserWithUsernamePassword(client, username, legacyPassword);

    await expectRejects(client.submitInteraction(), {
      code: 'session.mfa.require_mfa_verification',
      status: 403,
    });
    await expect(client.isAuthenticated()).resolves.toBe(false);

    await successfullyVerifyTotp(client, { code: authenticator.generate(mfa.secret) });

    const { redirectTo } = await client.submitInteraction();
    const userId = await processSession(client, redirectTo);
    await logoutClient(client);

    expect(userId).toBe(user.id);

    const updated = await getUser(user.id);
    expect(updated.name).toBe('Synced From Legacy');
    expect(updated.customData).toMatchObject({ legacySynced: true });
  });

  it('should keep a password set while the action runs when onlyIfNoPassword is set', async () => {
    const gate = await createActionGate();
    await upsertAction(actionKey, {
      script: gatedUpdateUserScript(gate.endpoint, true),
      enabled: true,
    });

    const username = generateUsername();
    const legacyPassword = generatePassword();
    const newPassword = generatePassword();
    const user = await createUserByAdmin({
      username,
      name: 'Local Profile',
      customData: { local: true },
      profile: { nickname: 'local' },
    });

    try {
      const client = await initExperienceClient();
      const requestsArrived = gate.waitForRequests(1);
      const signIn = client.verifyPassword({
        identifier: { type: SignInIdentifier.Username, value: username },
        password: legacyPassword,
      });

      await requestsArrived;
      await updateUserPassword(user.id, newPassword);
      gate.release();

      await expectRejects(signIn, {
        code: 'session.invalid_credentials',
        status: 422,
      });

      const stored = await getUser(user.id);
      expect(stored.name).toBe('Local Profile');
      expect(stored.customData).toEqual({ local: true });
      expect(stored.profile).toMatchObject({ nickname: 'local' });

      await signInWithPassword({
        identifier: { type: SignInIdentifier.Username, value: username },
        password: newPassword,
      });

      const failedClient = await initExperienceClient();
      await expectRejects(
        failedClient.verifyPassword({
          identifier: { type: SignInIdentifier.Username, value: username },
          password: legacyPassword,
        }),
        { code: 'session.invalid_credentials', status: 422 }
      );
    } finally {
      await gate.close();
      await trySafe(deleteUser(user.id));
    }
  });

  it('should overwrite a password set while the action runs when onlyIfNoPassword is omitted', async () => {
    const gate = await createActionGate();
    await upsertAction(actionKey, {
      script: gatedUpdateUserScript(gate.endpoint, false),
      enabled: true,
    });

    const username = generateUsername();
    const legacyPassword = generatePassword();
    const newPassword = generatePassword();
    const user = await createUserByAdmin({
      username,
      name: 'Local Profile',
      customData: { local: true },
      profile: { nickname: 'local' },
    });

    try {
      const client = await initExperienceClient();
      const requestsArrived = gate.waitForRequests(1);
      const signIn = client.verifyPassword({
        identifier: { type: SignInIdentifier.Username, value: username },
        password: legacyPassword,
      });

      await requestsArrived;
      await updateUserPassword(user.id, newPassword);
      gate.release();

      const { verificationId } = await signIn;
      expect(verificationId).toBeTruthy();

      const stored = await getUser(user.id);
      expect(stored.name).toBe('Migrated From Legacy');
      expect(stored.customData).toMatchObject({ legacySynced: true });
      expect(stored.profile).toMatchObject({ nickname: 'legacy-synced' });

      await signInWithPassword({
        identifier: { type: SignInIdentifier.Username, value: username },
        password: legacyPassword,
      });
    } finally {
      await gate.close();
      await trySafe(deleteUser(user.id));
    }
  });

  it('should complete two concurrent first sign-ins when onlyIfNoPassword is set', async () => {
    const gate = await createActionGate();
    await upsertAction(actionKey, {
      script: gatedUpdateUserScript(gate.endpoint, true),
      enabled: true,
    });

    const username = generateUsername();
    const legacyPassword = generatePassword();
    const user = await createUserByAdmin({
      username,
      name: 'Local Profile',
      customData: { local: true },
      profile: { nickname: 'local' },
    });

    try {
      const firstClient = await initExperienceClient();
      const secondClient = await initExperienceClient();
      const requestsArrived = gate.waitForRequests(2);
      const firstSignIn = firstClient.verifyPassword({
        identifier: { type: SignInIdentifier.Username, value: username },
        password: legacyPassword,
      });
      const secondSignIn = secondClient.verifyPassword({
        identifier: { type: SignInIdentifier.Username, value: username },
        password: legacyPassword,
      });

      await requestsArrived;
      gate.release();

      const [first, second] = await Promise.all([firstSignIn, secondSignIn]);
      expect(first.verificationId).toBeTruthy();
      expect(second.verificationId).toBeTruthy();

      const completedSignIns = [
        [firstClient, first.verificationId],
        [secondClient, second.verificationId],
      ] as const;

      await Promise.all(
        completedSignIns.map(async ([client, verificationId]) => {
          await client.identifyUser({ verificationId });
          const { redirectTo } = await client.submitInteraction();
          await expect(processSession(client, redirectTo)).resolves.toBe(user.id);
          await logoutClient(client);
        })
      );

      const stored = await getUser(user.id);
      expect(stored.name).toBe('Migrated From Legacy');
      expect(stored.customData).toMatchObject({ legacySynced: true });
      expect(stored.profile).toMatchObject({ nickname: 'legacy-synced' });
    } finally {
      await gate.close();
      await trySafe(deleteUser(user.id));
    }
  });
});

/* eslint-enable max-lines */
