import { ConnectorType } from '@logto/connector-kit';
import { InteractionEvent, MfaFactor } from '@logto/schemas';
import { generateStandardId } from '@logto/shared';

import {
  mockSocialConnectorId,
  mockSocialConnectorTarget,
} from '#src/__mocks__/connectors-mock.js';
import {
  createUserMfaVerification,
  deleteUser,
  getUser,
  getUserIdentity,
  putUserIdentity,
} from '#src/api/admin-user.js';
import { updateConnectorConfig } from '#src/api/connector.js';
import { updateSignInExperience } from '#src/api/sign-in-experience.js';
import { initExperienceClient, logoutClient, processSession } from '#src/helpers/client.js';
import {
  clearConnectorsByTypes,
  setEmailConnector,
  setSocialConnector,
} from '#src/helpers/connector.js';
import { signInWithSocial } from '#src/helpers/experience/index.js';
import { successfullyVerifySocialAccount } from '#src/helpers/experience/social-verification.js';
import { expectRejects } from '#src/helpers/index.js';
import {
  enableAllPasswordSignInMethods,
  enableMandatoryMfaWithTotp,
} from '#src/helpers/sign-in-experience.js';
import { generateNewUser } from '#src/helpers/user.js';
import { devFeatureTest, generateEmail } from '#src/utils.js';

describe('social sign-in and sign-up', () => {
  const connectorIdMap = new Map<string, string>();
  const socialUserId = generateStandardId();
  const email = generateEmail();
  const mockTokenResponse = {
    id_token: 'mid_token',
    access_token: 'access_token',
    token_type: 'bearer',
    scope: 'openid',
    expires_in: 3600,
  };

  beforeAll(async () => {
    await enableAllPasswordSignInMethods({
      identifiers: [],
      password: false,
      verify: false,
    });
    await clearConnectorsByTypes([ConnectorType.Social, ConnectorType.Email]);

    const { id: socialConnectorId } = await setSocialConnector();

    // Enable token storage
    await updateConnectorConfig(socialConnectorId, {
      enableTokenStorage: true,
    });

    await setEmailConnector();
    connectorIdMap.set(mockSocialConnectorId, socialConnectorId);
  });

  afterAll(async () => {
    await clearConnectorsByTypes([ConnectorType.Social]);
  });

  devFeatureTest.it(
    'remembers the connector when social sign-in switches to registration',
    async () => {
      const connectorId = connectorIdMap.get(mockSocialConnectorId)!;
      await updateSignInExperience({ showLastSignInMethod: true });

      try {
        const client = await initExperienceClient();
        const verificationId = await successfullyVerifySocialAccount(client, connectorId, {
          userId: generateStandardId(),
          email: generateEmail(),
        });
        await expectRejects(client.identifyUser({ verificationId }), {
          code: 'user.identity_not_exist',
          status: 404,
        });

        await client.updateInteractionEvent({ interactionEvent: InteractionEvent.Register });
        await client.identifyUser({ verificationId });
        const response = await client.submitInteraction();
        const userId = await processSession(client, response.redirectTo);
        await logoutClient(client);
        await deleteUser(userId);

        expect(response).toHaveProperty('signInMethod', { type: 'social', connectorId });
      } finally {
        await updateSignInExperience({ showLastSignInMethod: false });
      }
    }
  );

  it('should successfully sign-up with social and sync email', async () => {
    const userId = await signInWithSocial(
      connectorIdMap.get(mockSocialConnectorId)!,
      {
        id: socialUserId,
        email,
        tokenResponse: mockTokenResponse,
      },
      {
        registerNewUser: true,
      }
    );

    const { primaryEmail } = await getUser(userId);
    expect(primaryEmail).toBe(email);

    const { tokenSecret } = await getUserIdentity(userId, mockSocialConnectorTarget);
    expect(tokenSecret?.metadata.scope).toBe(mockTokenResponse.scope);
    expect(tokenSecret?.metadata.hasRefreshToken).toBe(false);
  });

  it('should successfully sign-up with social but not sync email if the email is registered by another user', async () => {
    const connectorId = connectorIdMap.get(mockSocialConnectorId);
    if (!connectorId) {
      throw new Error(`Connector not found.`);
    }

    const { userProfile, user } = await generateNewUser({
      primaryEmail: true,
    });

    const { primaryEmail } = userProfile;

    const userId = await signInWithSocial(
      connectorId,
      {
        id: generateStandardId(),
        email: primaryEmail,
      },
      {
        registerNewUser: true,
      }
    );

    expect(userId).not.toBe(user.id);
    const { primaryEmail: newUserPrimaryEmail } = await getUser(userId);
    expect(newUserPrimaryEmail).toBeNull();

    await Promise.all([deleteUser(userId), deleteUser(user.id)]);
  });

  it('should successfully sign-in with social and sync name', async () => {
    const connectorId = connectorIdMap.get(mockSocialConnectorId);
    if (!connectorId) {
      throw new Error(`Connector not found.`);
    }

    const userId = await signInWithSocial(connectorId, {
      id: socialUserId,
      email,
      name: 'John Doe',
      tokenResponse: {
        ...mockTokenResponse,
        refresh_token: 'refresh_token',
        scope: 'openid profile email',
      },
    });

    const { name } = await getUser(userId);

    expect(name).toBe('John Doe');

    const { tokenSecret } = await getUserIdentity(userId, mockSocialConnectorTarget);
    expect(tokenSecret?.metadata.scope).toBe('openid profile email');
    expect(tokenSecret?.metadata.hasRefreshToken).toBe(true);
    await deleteUser(userId);
  });

  it('should reject an email match with the provider linked', async () => {
    const connectorId = connectorIdMap.get(mockSocialConnectorId)!;
    const { userProfile, user } = await generateNewUser({ primaryEmail: true });
    await putUserIdentity(user.id, mockSocialConnectorTarget, { userId: generateStandardId() });

    const client = await initExperienceClient();
    const verificationId = await successfullyVerifySocialAccount(client, connectorId, {
      userId: generateStandardId(),
      email: userProfile.primaryEmail,
    });

    await expectRejects(client.identifyUser({ verificationId }), {
      code: 'user.social_provider_already_linked',
      status: 422,
    });
    await expectRejects(client.identifyUser({ verificationId, linkSocialIdentity: true }), {
      code: 'user.social_provider_already_linked',
      status: 422,
    });

    await deleteUser(user.id);
  });

  it('should reject submit if the provider got linked after identify', async () => {
    const connectorId = connectorIdMap.get(mockSocialConnectorId)!;
    const { userProfile, user } = await generateNewUser({ primaryEmail: true });

    const client = await initExperienceClient();
    const verificationId = await successfullyVerifySocialAccount(client, connectorId, {
      userId: generateStandardId(),
      email: userProfile.primaryEmail,
      tokenResponse: { ...mockTokenResponse, scope: 'openid email' },
    });
    await client.identifyUser({ verificationId, linkSocialIdentity: true });

    const linkedSocialUserId = generateStandardId();
    await signInWithSocial(
      connectorId,
      {
        id: linkedSocialUserId,
        email: userProfile.primaryEmail,
        tokenResponse: { ...mockTokenResponse, scope: 'openid profile' },
      },
      { linkSocial: true }
    );

    await expectRejects(client.submitInteraction(), {
      code: 'user.social_provider_already_linked',
      status: 422,
    });

    const { identities } = await getUser(user.id);
    expect(identities[mockSocialConnectorTarget]?.userId).toBe(linkedSocialUserId);
    const { tokenSecret } = await getUserIdentity(user.id, mockSocialConnectorTarget);
    expect(tokenSecret?.metadata.scope).toBe('openid profile');

    await deleteUser(user.id);
  });

  it('should successfully sign-in with linked email and sync name', async () => {
    const connectorId = connectorIdMap.get(mockSocialConnectorId);
    if (!connectorId) {
      throw new Error(`Connector not found.`);
    }

    const { userProfile, user } = await generateNewUser({
      primaryEmail: true,
    });

    const userId = await signInWithSocial(
      connectorId,
      {
        id: socialUserId,
        email: userProfile.primaryEmail,
        name: 'Foo Bar',
        tokenResponse: {
          ...mockTokenResponse,
          scope: 'openid profile phone',
        },
      },
      { linkSocial: true }
    );

    expect(userId).toBe(user.id);
    const { identities, name } = await getUser(userId);
    expect(identities[mockSocialConnectorTarget]).toBeTruthy();
    expect(name).toBe('Foo Bar');

    const { tokenSecret } = await getUserIdentity(userId, mockSocialConnectorTarget);
    expect(tokenSecret?.metadata.scope).toBe('openid profile phone');

    // Should delete the token set when the connector token storage is disabled
    await updateConnectorConfig(connectorId, {
      enableTokenStorage: false,
    });

    const { tokenSecret: updatedTokenSecret } = await getUserIdentity(
      userId,
      mockSocialConnectorTarget
    );
    expect(updatedTokenSecret).toBeUndefined();

    await deleteUser(userId);
  });

  it('applies connector MFA settings to registration and subsequent sign-ins', async () => {
    const connectorId = connectorIdMap.get(mockSocialConnectorId)!;
    const identity = {
      id: generateStandardId(),
      email: generateEmail(),
      tokenResponse: mockTokenResponse,
    };
    await enableMandatoryMfaWithTotp();
    try {
      await updateConnectorConfig(connectorId, { skipMfa: true });
      const userId = await signInWithSocial(connectorId, identity, { registerNewUser: true });
      try {
        await createUserMfaVerification(userId, MfaFactor.TOTP);
        await expect(signInWithSocial(connectorId, identity)).resolves.toBe(userId);

        await updateConnectorConfig(connectorId, { skipMfa: false });
        await expectRejects(signInWithSocial(connectorId, identity), {
          code: 'session.mfa.require_mfa_verification',
          status: 403,
        });
      } finally {
        await deleteUser(userId);
      }
    } finally {
      await enableAllPasswordSignInMethods();
    }
  });
});
