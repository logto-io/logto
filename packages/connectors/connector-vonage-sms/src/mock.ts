import type { VonageSmsConfig } from './types.js';

const mockedApiKey = 'api-key';
const mockedApiSecret = 'api-secret';
const mockedBrandName = 'brand name';

export const mockedConfig: VonageSmsConfig = {
  apiKey: mockedApiKey,
  apiSecret: mockedApiSecret,
  brandName: mockedBrandName,
  templates: [
    {
      usageType: 'Register',
      content: 'Your register code is {{code}}.',
    },
    {
      usageType: 'SignIn',
      content: 'Your sign-in code is {{code}}.',
    },
    {
      usageType: 'ForgotPassword',
      content: 'Your password reset code is {{code}}.',
    },
    {
      usageType: 'Generic',
      content: 'This is for testing purposes only. Your verification code is {{code}}.',
    },
  ],
};
