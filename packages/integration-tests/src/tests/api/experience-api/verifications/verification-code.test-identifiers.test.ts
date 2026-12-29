import { ConnectorType } from '@logto/connector-kit';
import { InteractionEvent, SignInIdentifier } from '@logto/schemas';

import { deleteUser } from '#src/api/admin-user.js';
import api from '#src/api/api.js';
import { getTestIdentifiersConfig, updateTestIdentifiersConfig } from '#src/api/logto-config.js';
import { initExperienceClient, logoutClient, processSession } from '#src/helpers/client.js';
import {
  clearConnectorsByTypes,
  setEmailConnector,
  setSmsConnector,
} from '#src/helpers/connector.js';
import {
  successfullySendVerificationCode,
  successfullyVerifyVerificationCode,
} from '#src/helpers/experience/verification-code.js';
import {
  createUserByAdmin,
  expectRejects,
  readConnectorMessage,
  removeConnectorMessage,
} from '#src/helpers/index.js';
import { enableAllVerificationCodeSignInMethods } from '#src/helpers/sign-in-experience.js';
import { devFeatureTest, generateEmail, generatePhone } from '#src/utils.js';

const fixedCode = '135790';

devFeatureTest.describe('test identifiers', () => {
  const phone = generatePhone();
  const email = generateEmail();

  beforeAll(async () => {
    await clearConnectorsByTypes([ConnectorType.Email, ConnectorType.Sms]);
    await setEmailConnector();
    await setSmsConnector();
    await enableAllVerificationCodeSignInMethods();
    await updateTestIdentifiersConfig({
      identifiers: [
        { phone, code: fixedCode },
        { email, code: fixedCode },
      ],
    });
  });

  afterAll(async () => {
    await updateTestIdentifiersConfig({ identifiers: [] });
    await clearConnectorsByTypes([ConnectorType.Email, ConnectorType.Sms]);
  });

  it.each([
    { type: SignInIdentifier.Phone, value: phone, message: 'Sms' },
    { type: SignInIdentifier.Email, value: email, message: 'Email' },
  ] as const)(
    'signs in with the fixed code without sending a message ($type)',
    async ({ type, value, message }) => {
      const { id: userId } = await createUserByAdmin(
        type === SignInIdentifier.Phone ? { primaryPhone: value } : { primaryEmail: value }
      );
      const identifier = { type, value };
      const client = await initExperienceClient();
      await removeConnectorMessage(message);

      const { verificationId } = await client.sendVerificationCode({
        identifier,
        interactionEvent: InteractionEvent.SignIn,
      });
      await expect(readConnectorMessage(message)).rejects.toThrow();

      await expectRejects(
        client.verifyVerificationCode({ identifier, verificationId, code: 'invalid_code' }),
        { code: 'verification_code.code_mismatch', status: 400 }
      );
      await successfullyVerifyVerificationCode(client, {
        identifier,
        verificationId,
        code: fixedCode,
      });
      await client.identifyUser({ verificationId });
      const { redirectTo } = await client.submitInteraction();
      await processSession(client, redirectTo);
      await logoutClient(client);

      await deleteUser(userId);
    }
  );

  it('still sends a message to other recipients', async () => {
    const client = await initExperienceClient();

    await successfullySendVerificationCode(client, {
      identifier: { type: SignInIdentifier.Phone, value: generatePhone() },
      interactionEvent: InteractionEvent.SignIn,
    });
  });

  it('does not expose the codes in the public sign-in experience', async () => {
    await expect(getTestIdentifiersConfig()).resolves.toMatchObject({
      identifiers: [{ code: fixedCode }, { code: fixedCode }],
    });
    await expect(api.get('.well-known/sign-in-exp').text()).resolves.not.toContain(fixedCode);
  });
});
