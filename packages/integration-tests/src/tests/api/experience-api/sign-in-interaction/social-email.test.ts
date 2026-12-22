import { once } from 'node:events';
import { createServer } from 'node:http';

import { ConnectorType } from '@logto/connector-kit';
import { UserScope } from '@logto/core-kit';
import { InteractionEvent, MfaFactor, MfaPolicy, SignInIdentifier } from '@logto/schemas';
import { assert } from '@silverhand/essentials';

import {
  enableAllAccountCenterFields,
  getAccountCenter,
  updateAccountCenter,
} from '#src/api/account-center.js';
import {
  createUser,
  deleteUser,
  getUser,
  getUserOrganizations,
  updateUserPassword,
} from '#src/api/admin-user.js';
import { baseApi } from '#src/api/api.js';
import { postConnector } from '#src/api/connector.js';
import { updatePrimaryEmail } from '#src/api/my-account.js';
import { updateSignInExperience } from '#src/api/sign-in-experience.js';
import {
  createAndVerifyVerificationCode,
  createVerificationRecordByPassword,
} from '#src/api/verification-record.js';
import { type ExperienceClient } from '#src/client/experience/index.js';
import { initExperienceClient, logoutClient, processSession } from '#src/helpers/client.js';
import {
  clearConnectorsByTypes,
  setEmailConnector,
  setSmsConnector,
  setSocialConnector,
} from '#src/helpers/connector.js';
import { successfullyVerifySocialAccount } from '#src/helpers/experience/social-verification.js';
import {
  successfullySendVerificationCode,
  successfullyVerifyVerificationCode,
} from '#src/helpers/experience/verification-code.js';
import { expectRejects } from '#src/helpers/index.js';
import { OrganizationApiTest } from '#src/helpers/organization.js';
import { enableAllPasswordSignInMethods } from '#src/helpers/sign-in-experience.js';
import { generateEmail, generatePassword, generatePhone, randomString } from '#src/utils.js';

const { Email, Phone } = SignInIdentifier;
const interactionEvent = InteractionEvent.Register;
const connectorTypes = [ConnectorType.Social, ConnectorType.Email, ConnectorType.Sms];
const organizationApi = new OrganizationApiTest();

beforeEach(async () => {
  await clearConnectorsByTypes(connectorTypes);
  await Promise.all([setEmailConnector(), setSmsConnector()]);
  await enableAllPasswordSignInMethods({ identifiers: [], password: false, verify: false });
  await updateSignInExperience({ socialSignIn: { skipRequiredIdentifiers: false } });
});

afterEach(async () => {
  await organizationApi.cleanUp();
  await clearConnectorsByTypes(connectorTypes);
});

const startRegistration = async (profile: Record<string, string> = {}) => {
  const { id } = await setSocialConnector();
  const client = await initExperienceClient({ interactionEvent });
  const verificationId = await successfullyVerifySocialAccount(client, id, {
    userId: randomString(),
    ...profile,
  });
  return { client, verificationId };
};

const verifyEmail = async (client: ExperienceClient, value: string) => {
  const identifier = { type: Email, value } as const;
  const verification = await successfullySendVerificationCode(client, {
    identifier,
    interactionEvent,
  });
  return successfullyVerifyVerificationCode(client, { identifier, ...verification });
};

it.each([
  { identifiers: [Email], missing: ['email'] },
  { identifiers: [Phone], missing: ['phone'] },
  { identifiers: [Email, Phone], missing: ['emailOrPhone'] },
])('requests $missing without a provider identifier', async ({ identifiers, missing }) => {
  await updateSignInExperience({ signUp: { identifiers, password: false, verify: true } });
  const { client, verificationId } = await startRegistration();

  await expectRejects(client.identifyUser({ verificationId }), {
    status: 422,
    code: 'user.missing_profile',
    expectData: (data) => {
      expect(data).toMatchObject({ missingProfile: missing });
    },
  });
});

it('accepts a provider phone for email or phone', async () => {
  await updateSignInExperience({
    signUp: { identifiers: [Email, Phone], password: false, verify: true },
  });
  const phone = generatePhone();
  const { client, verificationId } = await startRegistration({ phone });
  await client.identifyUser({ verificationId });
  const { redirectTo } = await client.submitInteraction();
  const id = await processSession(client, redirectTo);
  try {
    expect(await getUser(id)).toMatchObject({ primaryEmail: null, primaryPhone: phone });
  } finally {
    await deleteUser(id);
  }
});

it('still requires phone after independent email verification', async () => {
  await updateSignInExperience({
    signUp: {
      identifiers: [Email],
      secondaryIdentifiers: [{ identifier: Phone, verify: true }],
      password: false,
      verify: true,
    },
  });
  const { client, verificationId } = await startRegistration();
  const missingProfile = { status: 422, code: 'user.missing_profile' };
  await expectRejects(client.identifyUser({ verificationId }), {
    ...missingProfile,
    expectData: (data) => {
      expect(data).toMatchObject({ missingProfile: ['email', 'phone'] });
    },
  });
  await client.updateProfile({
    type: Email,
    verificationId: await verifyEmail(client, generateEmail()),
  });
  await expectRejects(client.identifyUser(), {
    ...missingProfile,
    expectData: (data) => {
      expect(data).toMatchObject({ missingProfile: ['phone'] });
    },
  });
});

it.each([true, false])(
  'provisions by domain with skipRequiredIdentifiers=%s',
  async (skipRequiredIdentifiers) => {
    const domain = `example-${randomString()}.com`.toLowerCase();
    const organization = await organizationApi.create({ name: randomString() });
    const role = await organizationApi.roleApi.create({ name: randomString() });
    await organizationApi.jit.addEmailDomain(organization.id, domain);
    await organizationApi.jit.roles.add(organization.id, [role.id]);
    await updateSignInExperience({
      signUp: { identifiers: [Email], password: false, verify: true },
      socialSignIn: { skipRequiredIdentifiers },
    });

    const email = generateEmail(domain);
    // The mock keeps extra fields in rawData without promoting them to the social profile.
    const { client, verificationId } = await startRegistration({ providerEmail: email });
    if (skipRequiredIdentifiers) {
      await client.identifyUser({ verificationId });
    } else {
      await expectRejects(client.identifyUser({ verificationId }), {
        status: 422,
        code: 'user.missing_profile',
      });
      await client.updateProfile({ type: Email, verificationId: await verifyEmail(client, email) });
      await client.identifyUser();
    }
    const { redirectTo } = await client.submitInteraction();
    const id = await processSession(client, redirectTo);
    try {
      expect(await getUser(id)).toMatchObject({
        primaryEmail: skipRequiredIdentifiers ? null : email,
      });
      expect(await getUserOrganizations(id)).toMatchObject(
        skipRequiredIdentifiers
          ? []
          : [{ id: organization.id, organizationRoles: [{ id: role.id }] }]
      );
    } finally {
      await deleteUser(id);
    }
  }
);

it.each([MfaPolicy.Mandatory, MfaPolicy.PromptOnlyAtSignIn])(
  'handles email enrollment with %s',
  async (policy) => {
    await updateSignInExperience({ mfa: { policy, factors: [MfaFactor.EmailVerificationCode] } });
    const { client, verificationId } = await startRegistration();
    await client.identifyUser({ verificationId });
    const email = generateEmail();
    if (policy === MfaPolicy.Mandatory) {
      await expectRejects(client.submitInteraction(), {
        status: 422,
        code: 'user.missing_mfa',
        unexpectedProperties: ['skippable'],
      });
      await client.bindMfa(MfaFactor.EmailVerificationCode, await verifyEmail(client, email));
    }
    const { redirectTo } = await client.submitInteraction();
    const id = await processSession(client, redirectTo);
    try {
      expect(await getUser(id)).toMatchObject({
        primaryEmail: policy === MfaPolicy.Mandatory ? email : null,
      });
    } finally {
      await deleteUser(id);
    }
  }
);

it('issues email claims only after adding a verified address', async () => {
  const { enabled, fields } = await getAccountCenter();
  const { id: connectorId } = await setSocialConnector();
  const userId = randomString();
  const login = async (interactionEvent: InteractionEvent) => {
    const client = await initExperienceClient({
      interactionEvent,
      config: { scopes: [UserScope.Email, UserScope.Profile] },
    });
    const verificationId = await successfullyVerifySocialAccount(client, connectorId, { userId });
    await client.identifyUser({ verificationId });
    const { redirectTo } = await client.submitInteraction();
    const id = await processSession(client, redirectTo);
    const api = baseApi.extend({
      headers: { Authorization: `Bearer ${await client.getAccessToken()}` },
    });
    const info = await api.get('oidc/me').json<{ email?: string }>();
    const claims = await client.getIdTokenClaims();
    return { id, client, api, claims, info };
  };
  const first = await login(InteractionEvent.Register);
  try {
    await enableAllAccountCenterFields();
    expect(first.claims.email).toBeFalsy();
    expect(first.info.email).toBeFalsy();
    const password = generatePassword();
    await updateUserPassword(first.id, password);
    const verificationRecordId = await createVerificationRecordByPassword(first.api, password);
    const email = generateEmail();
    const recordId = await createAndVerifyVerificationCode(first.api, {
      type: Email,
      value: email,
    });
    await updatePrimaryEmail(first.api, email, verificationRecordId, recordId);
    await logoutClient(first.client);

    const second = await login(InteractionEvent.SignIn);
    expect(second.id).toBe(first.id);
    expect(second.claims.email).toBe(email);
    expect(second.info.email).toBe(email);
    expect(await getUser(first.id)).toMatchObject({ primaryEmail: email });
    await logoutClient(second.client);
  } finally {
    await Promise.all([deleteUser(first.id), updateAccountCenter({ enabled, fields })]);
  }
});

it.each([true, false])(
  'matches and registers OAuth email with disableEmailSync=%s',
  async (disableEmailSync) => {
    const email = generateEmail();
    const profile = { id: randomString(), email };
    const provider = createServer((request, response) => {
      response.end(
        request.url === '/token' ? 'access_token=test&token_type=Bearer' : JSON.stringify(profile)
      );
    });
    provider.listen(0);
    await once(provider, 'listening');
    try {
      const address = provider.address();
      assert(address && typeof address !== 'string', new Error('Missing test provider address'));
      const endpoint = `http://${process.env.WEBHOOK_HOST_FOR_APP ?? '127.0.0.1'}:${address.port}`;
      const config = {
        clientId: 'client',
        clientSecret: 'secret',
        authorizationEndpoint: `${endpoint}/authorize`,
        tokenEndpoint: `${endpoint}/token`,
        userInfoEndpoint: `${endpoint}/userinfo`,
      };
      const { id } = await postConnector({
        connectorId: 'oauth2',
        metadata: { target: 'test-oauth', name: { en: 'Test OAuth' } },
        config: { ...config, disableEmailSync },
      });
      const user = await createUser({ primaryEmail: email });
      try {
        const client = await initExperienceClient({ interactionEvent: InteractionEvent.SignIn });
        const verificationId = await successfullyVerifySocialAccount(client, id, {});
        const data = await expectRejects(client.identifyUser({ verificationId }), {
          status: 404,
          code: 'user.identity_not_exist',
        });
        if (disableEmailSync) {
          expect(data).not.toHaveProperty('relatedUser');
        } else {
          expect(data).toMatchObject({ relatedUser: { type: Email, value: email } });
        }
        expect(await getUser(user.id)).toMatchObject({ primaryEmail: email });
      } finally {
        await deleteUser(user.id);
      }

      // Free the address first so duplicate-email suppression cannot mask a sync regression.
      const client = await initExperienceClient({ interactionEvent });
      const verificationId = await successfullyVerifySocialAccount(client, id, {});
      await client.identifyUser({ verificationId });
      const { redirectTo } = await client.submitInteraction();
      const userId = await processSession(client, redirectTo);
      try {
        expect(await getUser(userId)).toMatchObject({
          primaryEmail: disableEmailSync ? null : email,
          identities: { 'test-oauth': { userId: profile.id, details: { rawData: { email } } } },
        });
      } finally {
        await deleteUser(userId);
      }
    } finally {
      provider.close();
    }
  }
);
