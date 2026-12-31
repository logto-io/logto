import { TemplateType } from '@logto/connector-kit';

export const mockedConfig = {
  apiKey: 'sk_test_0123456789abcdef',
  sender: 'MyBrand',
  templates: [{ usageType: TemplateType.Generic, content: 'Your code: {{code}}' }],
};

export const messageId = '7f3c1a2e-4b5d-4c6e-8f90-123456789abc';
export const accepted = {
  bulkId: 'bulk-1',
  messages: [
    {
      messageId,
      to: '9613123456',
      status: { groupId: 1, groupName: 'PENDING', id: 26, name: 'PENDING_ACCEPTED' },
      error: null,
    },
  ],
};
export const message = {
  to: '9613123456',
  type: TemplateType.Generic,
  payload: { code: '000000' },
};
