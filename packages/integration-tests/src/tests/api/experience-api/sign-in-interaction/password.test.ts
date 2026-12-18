import { ForgotPasswordMethod, InteractionEvent, SignInIdentifier } from '@logto/schemas';

import { deleteUser, expireUserPassword, getUser } from '#src/api/admin-user.js';
import { updateSignInExperience } from '#src/api/sign-in-experience.js';
import { initExperienceClient, logoutClient, processSession } from '#src/helpers/client.js';
import { setEmailConnector, setSmsConnector } from '#src/helpers/connector.js';
import {
  identifyUserWithUsernamePassword,
  signInWithPassword,
} from '#src/helpers/experience/index.js';
import {
  successfullySendVerificationCode,
  successfullyVerifyVerificationCode,
} from '#src/helpers/experience/verification-code.js';
import { createUserByAdmin, expectRejects } from '#src/helpers/index.js';
import {
  disablePasswordExpiration,
  enableAllPasswordSignInMethods,
  enableAllVerificationCodeSignInMethods,
  enablePasswordExpiration,
} from '#src/helpers/sign-in-experience.js';
import { generateNewUser, UserApiTest } from '#src/helpers/user.js';
import { devFeatureTest, generateEmail, generatePassword, generateUsername } from '#src/utils.js';

const identifiersTypeToUserProfile = Object.freeze({
  username: 'username',
  email: 'primaryEmail',
  phone: 'primaryPhone',
  userId: '',
});

describe('sign-in with password verification happy path', () => {
  beforeAll(async () => {
    await enableAllPasswordSignInMethods();
    await Promise.all([setEmailConnector(), setSmsConnector()]);
  });

  devFeatureTest.it('returns the sign-in method only when the tenant opts in', async () => {
    const { user, userProfile } = await generateNewUser({ username: true, password: true });

    try {
      const signIn = async () => {
        const client = await initExperienceClient();
        await identifyUserWithUsernamePassword(client, userProfile.username, userProfile.password);
        const response = await client.submitInteraction();
        await processSession(client, response.redirectTo);
        await logoutClient(client);
        return response;
      };

      expect(await signIn()).not.toHaveProperty('signInMethod');
      await updateSignInExperience({ showLastSignInMethod: true });
      expect(await signIn()).toHaveProperty('signInMethod', {
        type: 'identifier',
        identifier: SignInIdentifier.Username,
      });
    } finally {
      await updateSignInExperience({ showLastSignInMethod: false });
      await deleteUser(user.id);
    }
  });

  it.each([SignInIdentifier.Username, SignInIdentifier.Email, SignInIdentifier.Phone])(
    'should sign-in with password using %p',
    async (identifier) => {
      const { userProfile, user } = await generateNewUser({
        [identifiersTypeToUserProfile[identifier]]: true,
        password: true,
      });

      await signInWithPassword({
        identifier: {
          type: identifier,
          value: userProfile[identifiersTypeToUserProfile[identifier]]!,
        },
        password: userProfile.password,
      });

      await deleteUser(user.id);
    }
  );

  // Only ASCII letters change case, so the match does not depend on the database locale.
  it('should sign-in with a non-ASCII email in another letter case', async () => {
    const local = `Ünïcode.${crypto.randomUUID()}`;
    const password = generatePassword();
    const user = await createUserByAdmin({ primaryEmail: `${local}@Example.com`, password });
    const upperAscii = local.replaceAll(/[a-z]/g, (letter) => letter.toUpperCase());

    await signInWithPassword({
      identifier: { type: SignInIdentifier.Email, value: `${upperAscii}@EXAMPLE.COM` },
      password,
    });

    await deleteUser(user.id);
  });

  it('sign-in with username and password and fulfill the email', async () => {
    await enableAllVerificationCodeSignInMethods({
      identifiers: [SignInIdentifier.Email],
      password: true,
      verify: true,
    });

    const { userProfile, user } = await generateNewUser({
      username: true,
      password: true,
    });
    const { username, password } = userProfile;

    const primaryEmail = generateEmail();

    const client = await initExperienceClient();

    await identifyUserWithUsernamePassword(client, username, password);

    await expectRejects(client.submitInteraction(), {
      code: 'user.missing_profile',
      status: 422,
    });

    const { verificationId, code: verificationCode } = await successfullySendVerificationCode(
      client,
      {
        identifier: { type: SignInIdentifier.Email, value: primaryEmail },
        interactionEvent: InteractionEvent.SignIn,
      }
    );

    await successfullyVerifyVerificationCode(client, {
      identifier: { type: SignInIdentifier.Email, value: primaryEmail },
      verificationId,
      code: verificationCode,
    });

    await client.updateProfile({ type: SignInIdentifier.Email, verificationId });

    const { redirectTo } = await client.submitInteraction();
    await processSession(client, redirectTo);
    await logoutClient(client);

    const { primaryEmail: syncedEmail } = await getUser(user.id);

    expect(syncedEmail).toBe(primaryEmail);

    await deleteUser(user.id);
  });

  it('should throw 422 if the fulfilled email is in the blocklist', async () => {
    const blockEmail = generateEmail();
    await updateSignInExperience({
      emailBlocklistPolicy: {
        customBlocklist: [blockEmail],
      },
    });

    const { userProfile, user } = await generateNewUser({
      username: true,
      password: true,
    });

    const { username, password } = userProfile;
    const client = await initExperienceClient();

    await identifyUserWithUsernamePassword(client, username, password);
    await expectRejects(client.submitInteraction(), {
      code: 'user.missing_profile',
      status: 422,
    });

    const { verificationId, code: verificationCode } = await successfullySendVerificationCode(
      client,
      {
        identifier: { type: SignInIdentifier.Email, value: blockEmail },
        interactionEvent: InteractionEvent.SignIn,
      }
    );

    await successfullyVerifyVerificationCode(client, {
      identifier: { type: SignInIdentifier.Email, value: blockEmail },
      verificationId,
      code: verificationCode,
    });

    await expectRejects(client.updateProfile({ type: SignInIdentifier.Email, verificationId }), {
      code: 'session.email_blocklist.email_not_allowed',
      status: 422,
    });

    await deleteUser(user.id);
  });
});

describe('phone number sanitisation sign-in test +61 412 345 678', () => {
  const testPhoneNumber = '61412345678';
  const testPhoneNumberWithLeadingZero = '610412345678';
  const password = generatePassword();
  const userApi = new UserApiTest();

  beforeAll(async () => {
    await enableAllPasswordSignInMethods();
    await updateSignInExperience({
      sentinelPolicy: {
        maxAttempts: 100,
      },
    });
  });

  afterEach(async () => {
    await userApi.cleanUp();
  });

  type TestCase = {
    registerPhone: string;
    signInPhone: string;
  };
  const testCases: TestCase[] = [
    {
      registerPhone: testPhoneNumber,
      signInPhone: testPhoneNumber,
    },
    {
      registerPhone: testPhoneNumberWithLeadingZero,
      signInPhone: testPhoneNumberWithLeadingZero,
    },
    {
      registerPhone: testPhoneNumber,
      signInPhone: testPhoneNumberWithLeadingZero,
    },
    {
      registerPhone: testPhoneNumberWithLeadingZero,
      signInPhone: testPhoneNumber,
    },
  ];

  it.each(testCases)(
    'should register with $registerPhone and sign-in with $signInPhone successfully',
    async ({ registerPhone, signInPhone }) => {
      const user = await userApi.create({
        primaryPhone: registerPhone,
        password,
      });

      await signInWithPassword({
        identifier: {
          type: SignInIdentifier.Phone,
          value: signInPhone,
        },
        password,
      });
    }
  );
});

describe('password expiration API contract', () => {
  const userApi = new UserApiTest();

  beforeAll(async () => {
    await enableAllPasswordSignInMethods({
      identifiers: [SignInIdentifier.Username],
      password: true,
      verify: false,
    });

    await setEmailConnector();
    await updateSignInExperience({
      forgotPasswordMethods: [ForgotPasswordMethod.EmailVerificationCode],
    });
    await enablePasswordExpiration({});
  });

  afterAll(async () => {
    await disablePasswordExpiration();
  });

  it('should return password.expired when verifying an expired password', async () => {
    const username = generateUsername();
    const password = generatePassword();

    const user = await userApi.create({ username, password });
    await expireUserPassword(user.id);

    const client = await initExperienceClient();
    await expectRejects(
      client.verifyPassword({
        identifier: {
          type: SignInIdentifier.Username,
          value: username,
        },
        password,
      }),
      {
        code: 'password.expired',
        status: 422,
      }
    );

    await deleteUser(user.id);
  });
});
