---
"@logto/console": minor
"@logto/core": minor
"@logto/schemas": minor
"@logto/connector-kit": minor
"@logto/connector-logto-sms": minor
---

add built-in SMS verification and a prepaid messaging wallet for Logto Cloud Pro and Enterprise tenants

Use Logto SMS without setting up a provider. Choose destination countries, review rates, top up your balance, and set a daily spending limit. Codes expire after 10 minutes and allow four attempts. Unverified codes receive a $0.05 verification fee refund; the SMS delivery charge still applies.

Connector authors can implement `ManagedSmsConnector` to send and check codes through a provider. When narrowing `AllConnector` to `ConnectorType.Sms`, check `'sendMessage' in connector` or `'managedVerification' in connector` before calling the corresponding method. Existing `SmsConnector` implementations can keep using `sendMessage`.
