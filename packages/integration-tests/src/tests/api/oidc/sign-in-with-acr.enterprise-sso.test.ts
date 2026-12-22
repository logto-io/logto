/**
 * @fileoverview SignIn with requested ACR through enterprise SSO: the upstream authentication
 * identifies the user but proves no Logto-verifiable factor, so a sign-in reaches the requested
 * class with the user's own first factor and MFA factor, and a registration by enrolling an MFA
 * factor.
 */
import { ConnectorType } from '@logto/connector-kit';
import {
  InteractionEvent,
  MfaFactor,
  MfaPolicy,
  MissingProfile,
  SignInIdentifier,
  VerificationType,
} from '@logto/schemas';
import { generateStandardId } from '@logto/shared';
import { authenticator } from 'otplib';

import { deleteUser } from '#src/api/admin-user.js';
import { updateSignInExperience } from '#src/api/sign-in-experience.js';
import { SsoConnectorApi } from '#src/api/sso-connector.js';
import { type ExperienceClient } from '#src/client/experience/index.js';
import { logoutClient } from '#src/helpers/client.js';
import { clearConnectorsByTypes, setEmailConnector } from '#src/helpers/connector.js';
import { signInWithEnterpriseSso } from '#src/helpers/experience/index.js';
import {
  createTotp,
  expectAuthenticationContext,
  finishSignIn,
  firstFactorAcr,
  initSignInWithAcr,
  mfaAcr,
  nowInSeconds,
} from '#src/helpers/experience/sign-in-with-acr.js';
import {
  successfullyCreateAndVerifyTotp,
  successfullyVerifyTotp,
} from '#src/helpers/experience/totp-verification.js';
import { expectRejects, readConnectorMessage } from '#src/helpers/index.js';
import {
  enableAllPasswordSignInMethods,
  resetMfaSettings,
} from '#src/helpers/sign-in-experience.js';
import { generateDomain, generateEmail, generatePassword } from '#src/utils.js';

/** The pinned-user variant: the request names only the identifier type and the server resolves the address. */
const verifyPrimaryEmailCode = async (client: ExperienceClient, email: string) => {
  const { verificationId } = await client.sendVerificationCode({
    identifier: { type: SignInIdentifier.Email },
    interactionEvent: InteractionEvent.SignIn,
  });
  const { code, address } = await readConnectorMessage('Email');
  expect(address).toBe(email);
  await client.verifyVerificationCode({
    identifier: { type: SignInIdentifier.Email },
    verificationId,
    code,
  });
  await client.identifyUser({ verificationId });
};

const expectFirstFactorRequired = async (client: ExperienceClient, selectedAcr: string) =>
  expectRejects(client.submitInteraction(), {
    code: 'session.step_up.require_verification',
    status: 403,
    expectData: (data: Record<string, unknown>) => {
      expect(data).toMatchObject({
        selectedAcr,
        availableMethods: [VerificationType.EmailVerificationCode],
      });
    },
  });

type SsoUserInfo = { sub: string; email?: string; email_verified?: boolean };

describe('enterprise SSO with requested ACR', () => {
  const ssoConnectorApi = new SsoConnectorApi();
  const domain = generateDomain();
  const userIds = new Set<string>();
  // eslint-disable-next-line @silverhand/fp/no-let -- Initialized in `beforeAll`.
  let connectorId = '';

  const generateSsoUserInfo = () => ({
    sub: generateStandardId(),
    email: generateEmail(domain),
    email_verified: true,
  });

  const createSsoUser = async (userInfo: SsoUserInfo) => {
    const id = await signInWithEnterpriseSso(connectorId, userInfo, true);
    userIds.add(id);

    return id;
  };

  /** Verify the mock enterprise SSO identity, without identifying or submitting. */
  const verifyEnterpriseSso = async (client: ExperienceClient, userInfo: SsoUserInfo) => {
    const state = 'state';
    const redirectUri = 'http://localhost:3000';
    const { verificationId } = await client.getEnterpriseSsoAuthorizationUri(connectorId, {
      redirectUri,
      state,
    });
    await client.verifyEnterpriseSsoAuthorization(connectorId, {
      verificationId,
      connectorData: userInfo,
    });

    return verificationId;
  };

  beforeAll(async () => {
    // An SMS connector left by another suite would make the phone establishable as well.
    await clearConnectorsByTypes([ConnectorType.Email, ConnectorType.Sms]);
    await setEmailConnector();
    // eslint-disable-next-line @silverhand/fp/no-mutation -- Assigned once in `beforeAll`.
    ({ id: connectorId } = await ssoConnectorApi.createMockOidcConnector([domain]));
    await enableAllPasswordSignInMethods({ identifiers: [], password: false, verify: false });
    await updateSignInExperience({
      singleSignOnEnabled: true,
      adaptiveMfa: { enabled: false },
      mfa: { factors: [MfaFactor.TOTP], policy: MfaPolicy.NoPrompt },
    });
  });

  afterAll(async () => {
    await resetMfaSettings();
    await Promise.all([
      ssoConnectorApi.cleanUp(),
      clearConnectorsByTypes([ConnectorType.Email]),
      ...Array.from(userIds, async (id) => deleteUser(id)),
    ]);
  });

  it('asks an SSO sign-in for the code to an email on the SSO-only domain when 1fa is requested', async () => {
    const userInfo = generateSsoUserInfo();
    const id = await createSsoUser(userInfo);
    const issuedAt = nowInSeconds();

    const client = await initSignInWithAcr(firstFactorAcr);
    await client.identifyUser({ verificationId: await verifyEnterpriseSso(client, userInfo) });

    await expectFirstFactorRequired(client, firstFactorAcr);
    await verifyPrimaryEmailCode(client, userInfo.email);

    expectAuthenticationContext(
      await finishSignIn(client),
      { sub: id, acr: firstFactorAcr, amr: ['fed', 'otp'] },
      issuedAt
    );
    await logoutClient(client);
  });

  it('offers to establish a first factor to an SSO sign-in without one', async () => {
    const userInfo = { sub: generateStandardId() };
    const id = await createSsoUser(userInfo);
    const issuedAt = nowInSeconds();

    const client = await initSignInWithAcr(firstFactorAcr);
    await client.identifyUser({ verificationId: await verifyEnterpriseSso(client, userInfo) });

    // The sign-in experience guards this payload strictly, so an extra key breaks its handler.
    await expectRejects(client.submitInteraction(), {
      code: 'user.missing_profile',
      status: 422,
      expectData: (data: Record<string, unknown>) => {
        expect(data).toEqual({
          missingProfile: [MissingProfile.password, MissingProfile.email],
          isEstablishment: true,
        });
      },
    });
    await client.updateProfile({ type: 'password', value: generatePassword() });

    expectAuthenticationContext(
      await finishSignIn(client),
      { sub: id, acr: firstFactorAcr, amr: ['fed', 'pwd'] },
      issuedAt
    );
    await logoutClient(client);
  });

  it('asks an SSO sign-in for a first factor, then the enrolled TOTP, when mfa is requested', async () => {
    const userInfo = generateSsoUserInfo();
    const id = await createSsoUser(userInfo);
    const secret = await createTotp(id);
    const issuedAt = nowInSeconds();

    const client = await initSignInWithAcr(mfaAcr);
    await client.identifyUser({ verificationId: await verifyEnterpriseSso(client, userInfo) });

    await expectFirstFactorRequired(client, mfaAcr);
    await verifyPrimaryEmailCode(client, userInfo.email);

    await expectRejects(client.submitInteraction(), {
      code: 'session.mfa.require_mfa_verification',
      status: 403,
    });
    await successfullyVerifyTotp(client, { code: authenticator.generate(secret) });

    expectAuthenticationContext(
      await finishSignIn(client),
      { sub: id, acr: mfaAcr, amr: ['fed', 'otp', 'mfa'] },
      issuedAt
    );
    await logoutClient(client);
  });

  it('requires an SSO registration to enroll TOTP when 1fa is requested', async () => {
    const issuedAt = nowInSeconds();

    const client = await initSignInWithAcr(firstFactorAcr);
    const verificationId = await verifyEnterpriseSso(client, generateSsoUserInfo());
    await client.updateInteractionEvent({ interactionEvent: InteractionEvent.Register });
    await client.identifyUser({ verificationId });

    await expectRejects(client.submitInteraction(), {
      code: 'user.missing_mfa',
      status: 422,
      expectData: (data: Record<string, unknown>) => {
        expect(data).toEqual({ availableFactors: [MfaFactor.TOTP] });
      },
    });
    await client.bindMfa(MfaFactor.TOTP, await successfullyCreateAndVerifyTotp(client));

    const claims = await finishSignIn(client);
    userIds.add(claims.sub);
    expectAuthenticationContext(claims, { acr: firstFactorAcr, amr: ['fed', 'otp'] }, issuedAt);
    await logoutClient(client);
  });
});
