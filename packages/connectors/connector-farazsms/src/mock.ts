import { TemplateType } from '@logto/connector-kit';

import type { FarazSmsConfig } from './types.js';

export const mockedConfig: FarazSmsConfig = {
  apiKey: 'test-api-key',
  lineNumber: '50002178584000',
  templates: [
    {
      usageType: TemplateType.SignIn,
      patternCode: 'signin-pattern',
      codeVariable: 'code',
      content: 'Your sign-in verification code is {{code}}.',
    },
    {
      usageType: TemplateType.Register,
      patternCode: 'register-pattern',
      codeVariable: 'code',
      content: 'Your sign-up verification code is {{code}}.',
    },
    {
      usageType: TemplateType.ForgotPassword,
      patternCode: 'forgot-pattern',
      codeVariable: 'otp',
      content: 'Your password change verification code is {{code}}.',
    },
    {
      usageType: TemplateType.Generic,
      content: 'Your verification code is {{code}}.',
    },
  ],
};

export const successResponse = {
  status: 'success',
  message: '',
  data: {
    id: 6_976_329,
    type: 'pattern',
    status: 'in-queue',
    metadata: {},
    schedule: null,
  },
};
