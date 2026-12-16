import { ConnectorType } from '@logto/connector-kit';
import { AgreeToTermsPolicy, SignInIdentifier, SignInMode } from '@logto/schemas';
import { assert } from '@silverhand/essentials';

import { mockSocialConnectorTarget } from '#src/__mocks__/connectors-mock.js';
import { createUser, deleteUser, getUser, putUserIdentity } from '#src/api/admin-user.js';
import { authedAdminApi } from '#src/api/api.js';
import { updateSignInExperience } from '#src/api/sign-in-experience.js';
import { demoAppUrl } from '#src/constants.js';
import {
  clearConnectorsByTypes,
  setEmailConnector,
  setSmsConnector,
  setSocialConnector,
} from '#src/helpers/connector.js';
import {
  enableAllPasswordSignInMethods,
  enableAllVerificationCodeSignInMethods,
  resetSignInExperience,
} from '#src/helpers/sign-in-experience.js';
import ExpectExperience from '#src/ui-helpers/expect-experience.js';
import { generateEmail, generatePhone, randomString } from '#src/utils.js';

const userCount = async () => {
  const { headers } = await authedAdminApi.get('users');
  return Number(headers.get('total-number'));
};

describe('automatic account linking', () => {
  beforeAll(async () => {
    await clearConnectorsByTypes([ConnectorType.Social, ConnectorType.Email, ConnectorType.Sms]);
    await setSocialConnector();
    await updateSignInExperience({
      termsOfUseUrl: null,
      privacyPolicyUrl: null,
      signUp: { identifiers: [], password: true, verify: false },
      signIn: {
        methods: [
          {
            identifier: SignInIdentifier.Username,
            password: true,
            verificationCode: false,
            isPasswordPrimary: true,
          },
        ],
      },
      singleSignOnEnabled: true,
      socialSignInConnectorTargets: ['mock-social'],
    });
  });

  it('should automatically link account', async () => {
    await updateSignInExperience({
      termsOfUseUrl: null,
      privacyPolicyUrl: null,
      socialSignIn: { automaticAccountLinking: true },
    });
    const socialUserId = 'foo_' + randomString();
    const user = await createUser({ primaryEmail: generateEmail() });
    const experience = new ExpectExperience(await browser.newPage());

    await experience.navigateTo(demoAppUrl.href);
    await experience.toProcessSocialSignIn({
      socialUserId,
      socialEmail: user.primaryEmail!,
    });

    experience.toMatchUrl(demoAppUrl);
    await experience.toMatchElement('div', { text: `User ID: ${user.id}` });
    await experience.toClick('div[role=button]', /sign out/i);
    await experience.page.close();

    await deleteUser(user.id);
  });

  it('should automatically link account even if the registration is disabled', async () => {
    await updateSignInExperience({
      termsOfUseUrl: null,
      privacyPolicyUrl: null,
      socialSignIn: { automaticAccountLinking: true },
      signInMode: SignInMode.SignIn,
    });

    const socialUserId = 'foo_' + randomString();
    const user = await createUser({ primaryEmail: generateEmail() });
    const experience = new ExpectExperience(await browser.newPage());

    await experience.navigateTo(demoAppUrl.href);
    await experience.toProcessSocialSignIn({
      socialUserId,
      socialEmail: user.primaryEmail!,
    });

    experience.toMatchUrl(demoAppUrl);
    await experience.toMatchElement('div', { text: `User ID: ${user.id}` });
    await experience.toClick('div[role=button]', /sign out/i);
    await experience.page.close();

    await deleteUser(user.id);

    // Reset the sign-in experience
    await updateSignInExperience({
      signInMode: SignInMode.SignInAndRegister,
    });
  });

  it('should automatically link account without verify terms of use', async () => {
    await updateSignInExperience({
      termsOfUseUrl: 'https://example.com/terms',
      privacyPolicyUrl: 'https://example.com/privacy',
      agreeToTermsPolicy: AgreeToTermsPolicy.ManualRegistrationOnly,
      socialSignIn: { automaticAccountLinking: true },
    });
    const socialUserId = 'foo_' + randomString();
    const user = await createUser({ primaryEmail: generateEmail() });
    const experience = new ExpectExperience(await browser.newPage());

    await experience.navigateTo(demoAppUrl.href);
    await experience.toProcessSocialSignIn({
      socialUserId,
      socialEmail: user.primaryEmail!,
    });

    experience.toMatchUrl(demoAppUrl);
    await experience.toMatchElement('div', { text: `User ID: ${user.id}` });
    await experience.toClick('div[role=button]', /sign out/i);
    await experience.page.close();

    await deleteUser(user.id);
  });

  it('should reject an email match with the provider linked', async () => {
    await updateSignInExperience({
      termsOfUseUrl: null,
      privacyPolicyUrl: null,
      socialSignIn: { automaticAccountLinking: true },
    });
    const user = await createUser({ primaryEmail: generateEmail() });
    await putUserIdentity(user.id, mockSocialConnectorTarget, {
      userId: 'linked_' + randomString(),
    });
    const experience = new ExpectExperience(await browser.newPage());

    await experience.navigateTo(demoAppUrl.href);
    await experience.toProcessSocialSignIn({
      socialUserId: 'foo_' + randomString(),
      socialEmail: user.primaryEmail!,
    });

    await experience.waitForToast(/already linked/i);
    experience.toBeAt('sign-in');
    await experience.page.close();

    await deleteUser(user.id);
  });

  it('should not automatically link account', async () => {
    await updateSignInExperience({
      termsOfUseUrl: null,
      privacyPolicyUrl: null,
      socialSignIn: { automaticAccountLinking: false },
    });
    const socialUserId = 'foo_' + randomString();
    const user = await createUser({ primaryEmail: generateEmail() });
    const experience = new ExpectExperience(await browser.newPage());

    await experience.navigateTo(demoAppUrl.href);
    await experience.toProcessSocialSignIn({
      socialUserId,
      socialEmail: user.primaryEmail!,
    });

    await experience.toClick('a', 'Create new one instead');
    experience.toMatchUrl(demoAppUrl);
    try {
      await experience.toMatchElement('div', { text: `User ID: ${user.id}`, timeout: 100 });
      throw new Error('User ID should not be displayed');
    } catch {}

    await experience.toClick('div[role=button]', /sign out/i);
    await experience.page.close();

    await deleteUser(user.id);
  });

  it.each([true, false])(
    'keeps unmatched subjects separate with automatic linking %s',
    async (automaticAccountLinking) => {
      await updateSignInExperience({
        signInMode: SignInMode.SignInAndRegister,
        socialSignIn: { automaticAccountLinking },
      });
      const existing = await createUser({ primaryEmail: generateEmail() });
      const count = await userCount();
      const socialUserId = randomString();
      const context = await browser.createBrowserContext();
      const experience = new ExpectExperience(await context.newPage());
      try {
        await experience.navigateTo(demoAppUrl.href);
        await experience.toProcessSocialSignIn({ socialUserId });
        const id = await experience.getUserIdFromDemoAppPage();
        assert(id, new Error('Missing user ID'));
        expect(id).not.toBe(existing.id);
        try {
          expect(await getUser(id)).toMatchObject({ primaryEmail: null });
          expect(await userCount()).toBe(count + 1);
          await experience.toClick('div[role=button]', /sign out/i);
          await experience.navigateTo(demoAppUrl.href);
          await experience.toProcessSocialSignIn({ socialUserId: randomString() });
          const otherId = await experience.getUserIdFromDemoAppPage();
          assert(otherId, new Error('Missing other user ID'));
          expect(otherId).not.toBe(id);
          expect(otherId).not.toBe(existing.id);
          try {
            expect(await userCount()).toBe(count + 2);
          } finally {
            await deleteUser(otherId);
          }
          await experience.toClick('div[role=button]', /sign out/i);
          await updateSignInExperience({ signInMode: SignInMode.SignIn });
          await experience.navigateTo(demoAppUrl.href);
          await experience.toProcessSocialSignIn({ socialUserId });
          expect(await experience.getUserIdFromDemoAppPage()).toBe(id);
          await experience.toClick('div[role=button]', /sign out/i);
          await experience.navigateTo(demoAppUrl.href);
          await experience.toProcessSocialSignIn({ socialUserId: randomString() });
          await experience.waitForToast(/not been registered/i);
          experience.toBeAt('sign-in');
          expect(await userCount()).toBe(count + 1);
        } finally {
          await deleteUser(id);
        }
      } finally {
        await context.close();
        await deleteUser(existing.id);
        await updateSignInExperience({ signInMode: SignInMode.SignInAndRegister });
      }
    }
  );

  it('still links by phone without provider email', async () => {
    await updateSignInExperience({ socialSignIn: { automaticAccountLinking: true } });
    const primaryPhone = generatePhone();
    const user = await createUser({ primaryPhone });
    const context = await browser.createBrowserContext();
    const experience = new ExpectExperience(await context.newPage());
    try {
      await experience.navigateTo(demoAppUrl.href);
      await experience.toProcessSocialSignIn({
        socialUserId: randomString(),
        socialPhone: primaryPhone,
      });
      expect(await experience.getUserIdFromDemoAppPage()).toBe(user.id);
    } finally {
      await context.close();
      await deleteUser(user.id);
    }
  });
});

describe('verified identifiers after social sign-up without email', () => {
  const { Email, Phone } = SignInIdentifier;
  const types = [ConnectorType.Social, ConnectorType.Email, ConnectorType.Sms];

  beforeAll(async () => {
    await clearConnectorsByTypes(types);
    await Promise.all([setEmailConnector(), setSmsConnector(), setSocialConnector()]);
    await updateSignInExperience({
      termsOfUseUrl: null,
      privacyPolicyUrl: null,
      socialSignIn: { automaticAccountLinking: false, skipRequiredIdentifiers: false },
      socialSignInConnectorTargets: [mockSocialConnectorTarget],
    });
  });

  afterAll(async () => {
    await resetSignInExperience();
    await clearConnectorsByTypes(types);
  });

  it.each([
    { identifiers: [Email], verificationCode: true },
    { identifiers: [Phone], verificationCode: true },
    { identifiers: [Email, Phone], verificationCode: true },
    { identifiers: [Email], verificationCode: false },
  ])(
    'handles $identifiers in use with code sign-in $verificationCode',
    async ({ identifiers, verificationCode }) => {
      const configure = verificationCode
        ? enableAllVerificationCodeSignInMethods
        : enableAllPasswordSignInMethods;
      await configure({ identifiers, password: !verificationCode, verify: true });
      const method = identifiers[0] === Phone ? ConnectorType.Sms : ConnectorType.Email;
      const value = method === ConnectorType.Email ? generateEmail() : generatePhone();
      const user = await createUser(
        method === ConnectorType.Email ? { primaryEmail: value } : { primaryPhone: value }
      );
      const context = await browser.createBrowserContext();
      const experience = new ExpectExperience(await context.newPage());
      try {
        await experience.navigateTo(demoAppUrl.href);
        await experience.toProcessSocialSignIn({ socialUserId: randomString() });
        await experience.toFillInput('identifier', value, { submit: true });
        await experience.toCompleteVerification('continue', method);
        if (verificationCode) {
          await experience.toClickButton(/link and continue/i);
          await experience.page.waitForSelector('div[class*=_infoCard]');
          expect(await experience.getUserIdFromDemoAppPage()).toBe(user.id);
        } else {
          await experience.toMatchElement('div', { text: /please try another email/i });
        }
      } finally {
        await context.close();
        await deleteUser(user.id);
      }
    }
  );

  it('skips the prompt when the tenant exempts social sign-up', async () => {
    await enableAllVerificationCodeSignInMethods({
      identifiers: [Email],
      password: false,
      verify: true,
    });
    await updateSignInExperience({ socialSignIn: { skipRequiredIdentifiers: true } });
    const context = await browser.createBrowserContext();
    const experience = new ExpectExperience(await context.newPage());
    try {
      await experience.navigateTo(demoAppUrl.href);
      await experience.toProcessSocialSignIn({ socialUserId: randomString() });
      const id = await experience.getUserIdFromDemoAppPage();
      assert(id, new Error('Missing user ID'));
      try {
        expect(await getUser(id)).toMatchObject({ primaryEmail: null });
      } finally {
        await deleteUser(id);
      }
    } finally {
      await context.close();
      await updateSignInExperience({ socialSignIn: { skipRequiredIdentifiers: false } });
    }
  });

  it('verifies a missing email when the required phone was supplied', async () => {
    await enableAllVerificationCodeSignInMethods({
      identifiers: [Email],
      secondaryIdentifiers: [{ identifier: Phone, verify: true }],
      password: false,
      verify: true,
    });
    const context = await browser.createBrowserContext();
    const experience = new ExpectExperience(await context.newPage());
    const primaryPhone = generatePhone();
    const primaryEmail = generateEmail();
    try {
      await experience.navigateTo(demoAppUrl.href);
      await experience.toProcessSocialSignIn({
        socialUserId: randomString(),
        socialPhone: primaryPhone,
      });
      await experience.toFillInput('identifier', primaryEmail, { submit: true });
      await experience.toCompleteVerification('continue', ConnectorType.Email);
      await experience.page.waitForSelector('div[class*=_infoCard]');
      const id = await experience.getUserIdFromDemoAppPage();
      assert(id, new Error('Missing user ID'));
      try {
        expect(await getUser(id)).toMatchObject({ primaryEmail, primaryPhone });
      } finally {
        await deleteUser(id);
      }
    } finally {
      await context.close();
    }
  });
});
