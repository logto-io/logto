import { ForgotPasswordMethod, InteractionEvent } from '@logto/schemas';

import { deleteUser } from '#src/api/admin-user.js';
import { updateSignInExperience } from '#src/api/sign-in-experience.js';
import { initExperienceClient } from '#src/helpers/client.js';
import { setEmailConnector } from '#src/helpers/connector.js';
import { identifyUserWithEmailVerificationCode } from '#src/helpers/experience/index.js';
import { expectRejects } from '#src/helpers/index.js';
import { generateNewUser } from '#src/helpers/user.js';

describe('experience API email lookup', () => {
  beforeAll(async () => {
    await setEmailConnector();
    await updateSignInExperience({
      forgotPasswordMethods: [ForgotPasswordMethod.EmailVerificationCode],
    });
  });

  it('does not identify a user by an email with a different non-ASCII letter', async () => {
    const { user, userProfile } = await generateNewUser({ primaryEmail: true });
    const client = await initExperienceClient({
      interactionEvent: InteractionEvent.ForgotPassword,
    });
    // Some database locales lower-case `İ` (U+0130) to `i`, yet this is a different address.
    const lookalike = userProfile.primaryEmail.replace(/\.io$/, '.İo');

    await expectRejects(identifyUserWithEmailVerificationCode(client, lookalike), {
      code: 'user.user_not_exist',
      status: 404,
    });
    await deleteUser(user.id);
  });
});
