import { InteractionEvent, SignInIdentifier } from '@logto/schemas';

import { deleteUser } from '#src/api/admin-user.js';
import { createOneTimeToken, deleteOneTimeTokenById } from '#src/api/one-time-token.js';
import { updateSignInExperience } from '#src/api/sign-in-experience.js';
import { initExperienceClient, logoutClient, processSession } from '#src/helpers/client.js';
import { setEmailConnector } from '#src/helpers/connector.js';
import {
  successfullySendVerificationCode,
  successfullyVerifyVerificationCode,
} from '#src/helpers/experience/verification-code.js';
import { expectRejects } from '#src/helpers/index.js';
import { generateEmail, generatePassword, generateUsername } from '#src/utils.js';

const methodNotEnabled = { code: 'user.sign_in_method_not_enabled', status: 422 };

/** Social and enterprise SSO registrations with this setting are covered by their own suites. */
describe('register without sign-up identifiers', () => {
  beforeAll(async () => {
    await setEmailConnector();
    await updateSignInExperience({
      signUp: { identifiers: [], password: false, verify: false },
    });
  });

  it('should reject an empty profile', async () => {
    const client = await initExperienceClient({ interactionEvent: InteractionEvent.Register });

    await expectRejects(client.identifyUser(), methodNotEnabled);
  });

  it('should reject a username and password', async () => {
    const client = await initExperienceClient({ interactionEvent: InteractionEvent.Register });
    await client.updateProfile({ type: SignInIdentifier.Username, value: generateUsername() });
    await client.updateProfile({ type: 'password', value: generatePassword() });

    await expectRejects(client.identifyUser(), methodNotEnabled);
  });

  it('should reject an email verification code', async () => {
    const client = await initExperienceClient({ interactionEvent: InteractionEvent.Register });
    const identifier = { type: SignInIdentifier.Email, value: generateEmail() } as const;
    const { verificationId, code } = await successfullySendVerificationCode(client, {
      identifier,
      interactionEvent: InteractionEvent.Register,
    });
    await successfullyVerifyVerificationCode(client, { identifier, verificationId, code });

    await expectRejects(client.identifyUser({ verificationId }), methodNotEnabled);
  });

  it('should register only the email of a one-time token', async () => {
    const email = generateEmail();
    const { id, token } = await createOneTimeToken({ email });
    const client = await initExperienceClient({ interactionEvent: InteractionEvent.Register });
    const { verificationId } = await client.verifyOneTimeToken({
      token,
      identifier: { type: SignInIdentifier.Email, value: email },
    });

    await client.updateProfile({ type: SignInIdentifier.Username, value: generateUsername() });
    await expectRejects(client.identifyUser(), methodNotEnabled);

    await client.identifyUser({ verificationId });
    const { redirectTo } = await client.submitInteraction();
    const userId = await processSession(client, redirectTo);
    await logoutClient(client);

    await deleteUser(userId);
    await deleteOneTimeTokenById(id);
  });
});
