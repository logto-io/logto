import { CaptchaType, FriendlyCaptchaApiEndpoint } from '@logto/schemas';

import {
  deleteCaptchaProvider,
  getCaptchaProvider,
  updateCaptchaProvider,
} from '#src/api/captcha-provider.js';
import { isDevFeaturesEnabled } from '#src/constants.js';
import { expectRejects } from '#src/helpers/index.js';

describe('captcha provider', () => {
  it('should update and get captcha provider successfully', async () => {
    await updateCaptchaProvider({
      config: {
        type: CaptchaType.Turnstile,
        siteKey: 'site_key',
        secretKey: 'secret_key',
      },
    });
    const captchaProvider = await getCaptchaProvider();

    expect(captchaProvider).toMatchObject({
      config: {
        type: CaptchaType.Turnstile,
        siteKey: 'site_key',
        secretKey: 'secret_key',
      },
    });

    await updateCaptchaProvider({
      config: {
        type: CaptchaType.RecaptchaEnterprise,
        siteKey: 'site_key',
        secretKey: 'secret_key',
        projectId: 'project_id',
        scoreThreshold: 0.7,
      },
    });

    const updatedCaptchaProvider = await getCaptchaProvider();

    expect(updatedCaptchaProvider).toMatchObject({
      config: {
        type: CaptchaType.RecaptchaEnterprise,
        siteKey: 'site_key',
        secretKey: 'secret_key',
        projectId: 'project_id',
        scoreThreshold: 0.7,
      },
    });
  });

  it('should update and get Cap captcha provider successfully', async () => {
    const config = {
      type: CaptchaType.Cap,
      endpoint: 'https://cap.example.com',
      siteKey: 'site_key',
      secretKey: 'secret_key',
    } as const;

    await updateCaptchaProvider({ config });

    await expect(getCaptchaProvider()).resolves.toMatchObject({ config });
  });

  it('should reject Cap captcha provider with a non-HTTP endpoint', async () => {
    await expectRejects(
      updateCaptchaProvider({
        config: {
          type: CaptchaType.Cap,
          endpoint: 'ftp://cap.example.com',
          siteKey: 'site_key',
          secretKey: 'secret_key',
        },
      }),
      { code: 'guard.invalid_input', status: 400 }
    );
  });

  it('only accepts an FCaptcha provider when dev features are enabled', async () => {
    const config = {
      type: CaptchaType.FCaptcha,
      endpoint: 'https://captcha.example.com/base/',
      siteKey: 'logto',
      secretKey: 'secret_key',
    } as const;

    if (!isDevFeaturesEnabled) {
      await expectRejects(updateCaptchaProvider({ config }), {
        code: 'guard.invalid_input',
        status: 400,
      });
      return;
    }

    await updateCaptchaProvider({ config });
    await expect(getCaptchaProvider()).resolves.toMatchObject({ config });
  });

  it.each([
    'invalid',
    'ftp://captcha.example.com',
    'https://user:pass@captcha.example.com',
    'https://*.example.com',
    'https://captcha.example.com/?key=value',
    'https://captcha.example.com/#fragment',
  ])('rejects an invalid FCaptcha base URL: %s', async (endpoint) => {
    await expectRejects(
      updateCaptchaProvider({
        config: { type: CaptchaType.FCaptcha, endpoint, siteKey: 'logto', secretKey: 'secret_key' },
      }),
      { code: 'guard.invalid_input', status: 400 }
    );
  });

  it('should update and get GeeTest captcha provider successfully', async () => {
    const config = {
      type: CaptchaType.Geetest,
      siteKey: 'captcha_id',
      secretKey: 'captcha_key',
    } as const;

    await updateCaptchaProvider({ config });

    await expect(getCaptchaProvider()).resolves.toMatchObject({ config });
  });

  it('should update and get Friendly Captcha provider successfully', async () => {
    const config = {
      type: CaptchaType.FriendlyCaptcha,
      siteKey: 'site_key',
      secretKey: 'api_key',
      apiEndpoint: FriendlyCaptchaApiEndpoint.Eu,
    } as const;

    await updateCaptchaProvider({ config });

    await expect(getCaptchaProvider()).resolves.toMatchObject({ config });
  });

  it('should reject an out-of-range score threshold', async () => {
    await expectRejects(
      updateCaptchaProvider({
        config: {
          type: CaptchaType.RecaptchaEnterprise,
          siteKey: 'site_key',
          secretKey: 'secret_key',
          projectId: 'project_id',
          scoreThreshold: 1.5,
        },
      }),
      {
        code: 'guard.invalid_input',
        status: 400,
      }
    );
  });

  it('should delete captcha provider successfully', async () => {
    await updateCaptchaProvider({
      config: {
        type: CaptchaType.Turnstile,
        siteKey: 'site_key',
        secretKey: 'secret_key',
      },
    });
    const captchaProvider = await getCaptchaProvider();

    expect(captchaProvider).toMatchObject({
      config: {
        type: CaptchaType.Turnstile,
        siteKey: 'site_key',
        secretKey: 'secret_key',
      },
    });

    await deleteCaptchaProvider();

    await expectRejects(getCaptchaProvider(), {
      code: 'entity.not_found',
      status: 404,
    });
  });
});
