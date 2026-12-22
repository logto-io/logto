/**
 * @fileoverview Enterprise SSO for an application that requests `acr_values`: the SSO callback
 * page opens the page the submission asks for, and the user ends up signed in.
 */
import { ConnectorType } from '@logto/connector-kit';
import { AgreeToTermsPolicy, LogtoAcr, MfaFactor, MfaPolicy } from '@logto/schemas';
import { generateStandardId } from '@logto/shared';
import { appendPath, assert, conditional } from '@silverhand/essentials';

import {
  createUserMfaVerification,
  deleteUser,
  updateUserPassword,
  verifyUserPassword,
} from '#src/api/admin-user.js';
import { updateSignInExperience } from '#src/api/sign-in-experience.js';
import { SsoConnectorApi } from '#src/api/sso-connector.js';
import { demoAppUrl, logtoUrl } from '#src/constants.js';
import { clearConnectorsByTypes, setEmailConnector } from '#src/helpers/connector.js';
import { signInWithEnterpriseSso } from '#src/helpers/experience/index.js';
import { readConnectorMessage } from '#src/helpers/index.js';
import {
  enableAllPasswordSignInMethods,
  resetMfaSettings,
} from '#src/helpers/sign-in-experience.js';
import ExpectTotpExperience from '#src/ui-helpers/expect-totp-experience.js';
import { generateDomain, generateEmail, generatePassword } from '#src/utils.js';

describe('enterprise SSO with requested ACR', () => {
  const ssoConnectorApi = new SsoConnectorApi();
  const domain = generateDomain();
  const userIds = new Set<string>();
  // eslint-disable-next-line @silverhand/fp/no-let -- Initialized in `beforeAll`.
  let connectorId = '';

  const createSsoUser = async (email?: string) => {
    const sub = generateStandardId();
    const id = await signInWithEnterpriseSso(
      connectorId,
      { sub, ...conditional(email && { email, email_verified: true }) },
      true
    );
    userIds.add(id);

    return { id, sub };
  };

  /**
   * Stand in for the identity provider: capture the authorization request for its `state`, then
   * load the callback as `sub`, in a browser context of its own so no session carries over. The
   * mock connector reads the user info from the callback's query, where only string claims fit.
   */
  const withSsoCallback = async (
    acrValues: LogtoAcr,
    sub: string,
    run: (experience: ExpectTotpExperience) => Promise<void>
  ) => {
    const context = await browser.createBrowserContext();

    try {
      const experience = new ExpectTotpExperience(await context.newPage());
      const url = new URL(demoAppUrl);
      url.searchParams.set('first_screen', 'single_sign_on');
      url.searchParams.set('acr_values', acrValues);
      await experience.toStart(url);

      const callbackUrl = appendPath(new URL(logtoUrl), 'callback', connectorId);
      const identityProviderRequest = experience.page.waitForRequest(
        (request) => new URL(request.url()).searchParams.get('redirect_uri') === callbackUrl.href
      );
      await experience.toFillInput('identifier', generateEmail(domain), {
        submit: true,
        shouldNavigate: false,
      });
      const request = await identityProviderRequest;

      callbackUrl.searchParams.set('state', new URL(request.url()).searchParams.get('state') ?? '');
      callbackUrl.searchParams.set('sub', sub);
      await experience.navigateTo(callbackUrl);

      await run(experience);
    } finally {
      await context.close();
    }
  };

  beforeAll(async () => {
    await clearConnectorsByTypes([ConnectorType.Email]);
    await setEmailConnector();
    // eslint-disable-next-line @silverhand/fp/no-mutation -- Assigned once in `beforeAll`.
    ({ id: connectorId } = await ssoConnectorApi.createMockOidcConnector([domain]));
    await enableAllPasswordSignInMethods({ identifiers: [], password: false, verify: false });
    await updateSignInExperience({
      singleSignOnEnabled: true,
      termsOfUseUrl: null,
      privacyPolicyUrl: null,
      agreeToTermsPolicy: AgreeToTermsPolicy.Automatic,
      forgotPasswordMethods: [],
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

  it('should bind TOTP when registering', async () => {
    await withSsoCallback(LogtoAcr.FirstFactor, generateStandardId(), async (experience) => {
      await experience.toBindTotp();
      userIds.add(await experience.getUserIdFromDemoAppPage());
    });
  });

  it('should verify the email code when signing in', async () => {
    const { id, sub } = await createSsoUser(generateEmail(domain));

    await withSsoCallback(LogtoAcr.FirstFactor, sub, async (experience) => {
      await experience.waitToBeAt('step-up/verification-code/email');
      const { code } = await readConnectorMessage('Email');
      await experience.toFillVerificationCode(code);
      await experience.page.waitForSelector('img[alt="Congrats"]');
      expect(await experience.getUserIdFromDemoAppPage()).toBe(id);
    });
  });

  it('should set a password when signing in without a first factor', async () => {
    const { id, sub } = await createSsoUser();
    const password = generatePassword();

    await withSsoCallback(LogtoAcr.FirstFactor, sub, async (experience) => {
      await experience.waitToBeAt('continue/password');
      await experience.toFillNewPasswords(password);
      await experience.page.waitForSelector('img[alt="Congrats"]');
      expect(await experience.getUserIdFromDemoAppPage()).toBe(id);
    });
    await verifyUserPassword(id, password);
  });

  it('should verify the password and TOTP when signing in with mfa requested', async () => {
    const { id, sub } = await createSsoUser(generateEmail(domain));
    const password = generatePassword();
    await updateUserPassword(id, password);
    const totp = await createUserMfaVerification(id, MfaFactor.TOTP);
    assert(totp.type === MfaFactor.TOTP, new Error('unexpected MFA factor type'));

    await withSsoCallback(LogtoAcr.Mfa, sub, async (experience) => {
      await experience.waitToBeAt('step-up');
      await experience.toClickButton(/Password/, false);
      await experience.waitToBeAt('step-up/password');
      await experience.toFillInput('password', password, { submit: true, shouldNavigate: false });
      await experience.toVerifyTotp(totp.secret);
      expect(await experience.getUserIdFromDemoAppPage()).toBe(id);
    });
  });
});
