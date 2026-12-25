import { InteractionEvent, MfaFactor, SignInIdentifier } from '@logto/schemas';
import { generateStandardId } from '@logto/shared';
import { trySafe } from '@silverhand/essentials';

import { createUserMfaVerification, deleteUser } from '#src/api/admin-user.js';
import { updateSignInExperience } from '#src/api/sign-in-experience.js';
import { SsoConnectorApi } from '#src/api/sso-connector.js';
import { initExperienceClient } from '#src/helpers/client.js';
import {
  identifyWithEnterpriseSso,
  verifyWithEnterpriseSso,
} from '#src/helpers/experience/enterprise-sso-verification.js';
import {
  identifyUserWithUsernamePassword,
  signInWithEnterpriseSso,
} from '#src/helpers/experience/index.js';
import { expectRejects } from '#src/helpers/index.js';
import {
  enableAllPasswordSignInMethods,
  enableMandatoryMfaWithTotp,
  resetMfaSettings,
} from '#src/helpers/sign-in-experience.js';
import { generateNewUserProfile, UserApiTest } from '#src/helpers/user.js';
import { devFeatureTest, generateEmail } from '#src/utils.js';

const domain = 'mfa-gate-record-binding.com';

describe('the MFA exemption of a first-factor record is bound to the account it identified', () => {
  const ssoConnectorApi = new SsoConnectorApi();
  const userApi = new UserApiTest();

  /** The SSO identity of an account of its own, not of the account being signed in. */
  const ssoAccountIdentity = {
    sub: generateStandardId(),
    email: generateEmail(domain),
    email_verified: true,
  };
  // eslint-disable-next-line @silverhand/fp/no-let -- Assigned once the SSO account is provisioned.
  let ssoAccountUserId = '';

  const connectorId = () => {
    const id = ssoConnectorApi.firstConnectorId;

    if (!id) {
      throw new Error('SSO connector is not created');
    }

    return id;
  };

  const verifySsoAuthorization = async (
    client: Awaited<ReturnType<typeof initExperienceClient>>,
    identity = ssoAccountIdentity
  ) => verifyWithEnterpriseSso(client, connectorId(), identity);

  const createUserWithTotp = async () => {
    const { username, password } = generateNewUserProfile({ username: true, password: true });
    const { id } = await userApi.create({ username, password });
    await createUserMfaVerification(id, MfaFactor.TOTP);

    return { username, password };
  };

  beforeAll(async () => {
    await ssoConnectorApi.createMockOidcConnector([domain]);
    await enableAllPasswordSignInMethods({
      identifiers: [SignInIdentifier.Username],
      password: true,
      verify: false,
    });
    await updateSignInExperience({ singleSignOnEnabled: true });
    // Provision the SSO account, so that the assertion identifies an account that does exist.
    // eslint-disable-next-line @silverhand/fp/no-mutation -- Assigned once, see the declaration.
    ssoAccountUserId = await signInWithEnterpriseSso(connectorId(), ssoAccountIdentity, true);
    await enableMandatoryMfaWithTotp();
  });

  afterAll(async () => {
    await Promise.all([
      ssoConnectorApi.cleanUp(),
      userApi.cleanUp(),
      // The sign-in flow provisioned this account, so `userApi` does not track it.
      trySafe(deleteUser(ssoAccountUserId)),
    ]);
    await resetMfaSettings();
  });

  it('should require MFA verification when the record identified nobody', async () => {
    const { username, password } = await createUserWithTotp();

    const client = await initExperienceClient();
    await verifySsoAuthorization(client);
    await identifyUserWithUsernamePassword(client, username, password);

    await expectRejects(client.submitInteraction(), {
      code: 'session.mfa.require_mfa_verification',
      status: 403,
    });
  });

  it('should require MFA verification when the record outlived an interaction event change', async () => {
    const { username, password } = await createUserWithTotp();

    const client = await initExperienceClient();
    const verificationId = await verifySsoAuthorization(client);
    await client.identifyUser({ verificationId });

    // The switch discards the identified user and keeps the verification records.
    await client.updateInteractionEvent({ interactionEvent: InteractionEvent.Register });
    await client.updateInteractionEvent({ interactionEvent: InteractionEvent.SignIn });

    // Without this, a switch that also dropped the record would leave the case asserting the
    // same thing as the one above.
    const { verificationRecords } = await client.getInteractionData();
    expect(verificationRecords).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: verificationId })])
    );

    await identifyUserWithUsernamePassword(client, username, password);

    await expectRejects(client.submitInteraction(), {
      code: 'session.mfa.require_mfa_verification',
      status: 403,
    });
  });

  it('should require MFA verification when the identification with the record was refused', async () => {
    const { username, password } = await createUserWithTotp();

    const client = await initExperienceClient();
    const verificationId = await verifySsoAuthorization(client);
    await identifyUserWithUsernamePassword(client, username, password);

    // The record resolves to another account, so it cannot identify this one.
    await expectRejects(client.identifyUser({ verificationId }), {
      code: 'session.identity_conflict',
      status: 409,
    });

    await expectRejects(client.submitInteraction(), {
      code: 'session.mfa.require_mfa_verification',
      status: 403,
    });
  });

  devFeatureTest.describe('a connector with bypass on replaces one with bypass off', () => {
    const mfaRequired = { code: 'session.mfa.require_mfa_verification', status: 403 };

    it.each([{ linked: true }, { linked: false }])(
      'should require MFA verification, identity already linked: $linked',
      async ({ linked }) => {
        const { id: strictConnectorId } = await ssoConnectorApi.createMockOidcConnector(
          [domain],
          undefined,
          undefined,
          false
        );
        const primaryEmail = generateEmail(domain);
        const { id: userId } = await userApi.create({ primaryEmail });
        const identity = { sub: generateStandardId(), email: primaryEmail, email_verified: true };

        if (linked) {
          await resetMfaSettings();
          await signInWithEnterpriseSso(strictConnectorId, identity);
          await enableMandatoryMfaWithTotp();
        }
        await createUserMfaVerification(userId, MfaFactor.TOTP);

        const client = await initExperienceClient();
        await identifyWithEnterpriseSso(client, strictConnectorId, identity);
        const verificationId = await verifySsoAuthorization(client, identity);
        await expectRejects(client.submitInteraction(), mfaRequired);

        await client.identifyUser({ verificationId });
        await expectRejects(client.submitInteraction(), mfaRequired);
      }
    );
  });

  it('should require an enrolled MFA factor when the record identified nobody', async () => {
    const { username, password } = generateNewUserProfile({ username: true, password: true });
    await userApi.create({ username, password });

    const client = await initExperienceClient();
    await verifySsoAuthorization(client);
    await identifyUserWithUsernamePassword(client, username, password);

    await expectRejects(client.submitInteraction(), {
      code: 'user.missing_mfa',
      status: 422,
    });
  });
});
