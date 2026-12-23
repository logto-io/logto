import { TemplateType } from '@logto/connector-kit';

export const mockedConfig = {
  username: 'test-trunk',
  password: 'test-password',
  source: 'Test123',
  templates: [{ usageType: TemplateType.Generic, content: 'Your code: {{code}}' }],
};

export const campaignId = '1111aaaa-1a1a-41a1-aaaa-11aaaaa11111';
export const messageId = '550e8400-e29b-41d4-a716-446655440000';
export const accepted = { data: { type: 'outbound_messages', id: messageId } };
export const message = {
  to: '15551234567',
  type: TemplateType.Generic,
  payload: { code: '000000' },
};
