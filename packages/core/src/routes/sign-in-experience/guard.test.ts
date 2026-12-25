import type { CreateSignInExperience, SignInExperience } from '@logto/schemas';
import { pickDefault } from '@logto/shared/esm';

import { mockLanguageInfo, mockSignInExperience } from '#src/__mocks__/index.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { MockTenant } from '#src/test-utils/tenant.js';

const { jest } = import.meta;

const validateLanguageInfo = jest.fn();

const tenantContext = new MockTenant(
  undefined,
  {
    signInExperiences: {
      updateDefaultSignInExperience: async (
        data: Partial<CreateSignInExperience>
      ): Promise<SignInExperience> => ({
        ...mockSignInExperience,
        ...data,
      }),
      findDefaultSignInExperience: jest.fn().mockResolvedValue(mockSignInExperience),
    },
  },
  undefined,
  {
    signInExperiences: {
      validateLanguageInfo,
    },
  }
);

const signInExperiencesRoutes = await pickDefault(import('./index.js'));
const { createRequester } = await import('#src/utils/test-utils.js');
const signInExperienceRequester = createRequester({
  authedRoutes: signInExperiencesRoutes,
  tenantContext,
});

const expectPatchResponseStatus = async (
  signInExperience: Record<string, unknown>,
  status: number
) => {
  const response = await signInExperienceRequester.patch('/sign-in-exp').send(signInExperience);
  expect(response.status).toEqual(status);
};

const validBooleans = [true, false];
const invalidBooleans = [undefined, null, 0, 1, '0', '1', 'true', 'false'];

beforeEach(() => {
  jest.clearAllMocks();
});

describe('terms of use url', () => {
  describe('termsOfUseUrl', () => {
    test.each([undefined, null, '', 'http://silverhand.com/terms', 'https://logto.dev/terms'])(
      '%p should success',
      async (termsOfUseUrl) => {
        const signInExperience = {
          termsOfUseUrl,
        };
        await expectPatchResponseStatus(signInExperience, 200);
      }
    );

    test.each([' \t\n\r', 'non-url'])('%p should fail', async (termsOfUseUrl) => {
      const signInExperience = { termsOfUseUrl };
      await expectPatchResponseStatus(signInExperience, 400);
    });
  });
});

describe('privacy policy url', () => {
  describe('privacyPolicyUrl', () => {
    test.each([undefined, null, '', 'http://silverhand.com/privacy', 'https://logto.dev/privacy'])(
      '%p should success',
      async (privacyPolicyUrl) => {
        const signInExperience = {
          privacyPolicyUrl,
        };
        await expectPatchResponseStatus(signInExperience, 200);
      }
    );

    test.each([' \t\n\r', 'non-url'])('%p should fail', async (privacyPolicyUrl) => {
      const signInExperience = { privacyPolicyUrl };
      await expectPatchResponseStatus(signInExperience, 400);
    });
  });
});

describe('languageInfo', () => {
  describe('appendUiLocalesToTermsUrls', () => {
    test.each(validBooleans)('preserves %p', async (appendUiLocalesToTermsUrls) => {
      const languageInfo = { ...mockLanguageInfo, appendUiLocalesToTermsUrls };
      const response = await signInExperienceRequester.patch('/sign-in-exp').send({ languageInfo });
      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ languageInfo });
    });

    it('ignores the option when dev features are disabled', async () => {
      setDevFeaturesEnabled(false);
      try {
        const requester = createRequester({ authedRoutes: signInExperiencesRoutes, tenantContext });
        const languageInfo = { ...mockLanguageInfo, appendUiLocalesToTermsUrls: true };
        const response = await requester.patch('/sign-in-exp').send({ languageInfo });
        expect(response.status).toBe(200);
        expect(response.body).not.toHaveProperty('languageInfo.appendUiLocalesToTermsUrls');
      } finally {
        resetDevFeaturesEnabled();
      }
    });

    it('rejects a non-boolean value', async () => {
      await expectPatchResponseStatus(
        { languageInfo: { ...mockLanguageInfo, appendUiLocalesToTermsUrls: 'true' } },
        400
      );
    });
  });

  describe('autoDetect', () => {
    test.each(validBooleans)('%p should success', async (autoDetect) => {
      const signInExperience = { languageInfo: { ...mockLanguageInfo, autoDetect } };
      await expectPatchResponseStatus(signInExperience, 200);
    });

    test.each(invalidBooleans)('%p should fail', async (autoDetect) => {
      const signInExperience = { languageInfo: { ...mockLanguageInfo, autoDetect } };
      await expectPatchResponseStatus(signInExperience, 400);
    });
  });

  const validLanguages = ['en', 'pt-PT', 'zh-HK', 'zh-TW'];
  const invalidLanguages = [undefined, null, '', ' \t\n\r', 'ab', 'xx-XX'];

  describe('fallbackLanguage', () => {
    test.each(validLanguages)('%p should success', async (fallbackLanguage) => {
      const signInExperience = { languageInfo: { ...mockLanguageInfo, fallbackLanguage } };
      await expectPatchResponseStatus(signInExperience, 200);
    });

    test.each(invalidLanguages)('%p should fail', async (fallbackLanguage) => {
      const signInExperience = { languageInfo: { ...mockLanguageInfo, fallbackLanguage } };
      await expectPatchResponseStatus(signInExperience, 400);
    });
  });

  it('should call validateLanguageInfo', async () => {
    const signInExperience = { languageInfo: mockLanguageInfo };
    await expectPatchResponseStatus(signInExperience, 200);
    expect(validateLanguageInfo).toBeCalledWith(mockLanguageInfo);
  });
});

describe('socialSignInConnectorTargets', () => {
  test.each([[['facebook']], [['facebook', 'github']]])(
    '%p should success',
    async (socialSignInConnectorTargets) => {
      await expectPatchResponseStatus(
        {
          socialSignInConnectorTargets,
        },
        200
      );
    }
  );
});

describe('password expiration policy', () => {
  it('should fail when an enabled policy is missing validPeriodDays', async () => {
    await expectPatchResponseStatus(
      {
        passwordExpiration: {
          enabled: true,
        },
      },
      400
    );
  });

  it('should fail when validPeriodDays is less than 1', async () => {
    await expectPatchResponseStatus(
      {
        passwordExpiration: {
          enabled: true,
          validPeriodDays: 0,
        },
      },
      400
    );
  });
});
