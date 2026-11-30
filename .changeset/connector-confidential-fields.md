---
"@logto/connector-alipay-native": patch
"@logto/connector-alipay-web": patch
"@logto/connector-aliyun-dm": patch
"@logto/connector-aliyun-sms": patch
"@logto/connector-aliyun-sms-mas": patch
"@logto/connector-amazon": patch
"@logto/connector-aws-ses": patch
"@logto/connector-azuread": patch
"@logto/connector-dingtalk-web": patch
"@logto/connector-discord": patch
"@logto/connector-facebook": patch
"@logto/connector-feishu-web": patch
"@logto/connector-gatewayapi-sms": patch
"@logto/connector-github": patch
"@logto/connector-google": patch
"@logto/connector-http-email": patch
"@logto/connector-http-sms": patch
"@logto/connector-kakao": patch
"@logto/connector-kook": patch
"@logto/connector-line": patch
"@logto/connector-linkedin": patch
"@logto/connector-logto-email": patch
"@logto/connector-mailgun": patch
"@logto/connector-mailjunky": patch
"@logto/connector-naver": patch
"@logto/connector-oauth": patch
"@logto/connector-postmark": patch
"@logto/connector-qq": patch
"@logto/connector-saml": patch
"@logto/connector-sendgrid-email": patch
"@logto/connector-slack": patch
"@logto/connector-smsaero": patch
"@logto/connector-smtp": patch
"@logto/connector-smtp2go-email": patch
"@logto/connector-tencent-sms": patch
"@logto/connector-twilio-sms": patch
"@logto/connector-vonage-sms": patch
"@logto/connector-wechat-native": patch
"@logto/connector-wechat-web": patch
"@logto/connector-wecom": patch
"@logto/connector-whatsapp-sms": patch
"@logto/connector-x": patch
"@logto/connector-xiaomi": patch
"@logto/connector-yunpian-sms": patch
---

mark credential fields as confidential in built-in connector configuration metadata

Mark `authToken` (Twilio), `serverToken` (Postmark), `accessToken` (WhatsApp), `apikey` (Yunpian), `apiToken` (GatewayAPI), `authorization` (HTTP Email and HTTP SMS), and SAML private key password fields as confidential so they are masked by default in the Console UI.
