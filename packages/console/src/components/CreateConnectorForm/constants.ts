import { ServiceConnector } from '@logto/connector-kit';

export const featuredConnectorTargets = [
  // Social
  'google',
  'apple',
  'facebook',
  'github',
  'discord',
  'wechat',
  'alipay',
  'kakao',
  'naver',
  'azuread',
  // Email
  'logto-email',
  'aws-ses',
  'sendgrid-mail',
  'aliyun-dm',
  // SMS
  ServiceConnector.Sms,
  'twilio-sms',
  'aliyun-sms',
  'tencent-sms',
];
