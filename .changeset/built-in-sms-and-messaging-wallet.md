---
"@logto/console": minor
"@logto/core": minor
"@logto/schemas": minor
"@logto/phrases": minor
"@logto/connector-kit": minor
"@logto/connector-logto-sms": minor
---

add built-in SMS verification and a prepaid messaging wallet for Logto Cloud Pro and Enterprise tenants

Use Logto SMS without setting up a provider. Choose destination countries, review rates, top up your balance, and set a daily spending limit. Codes expire after 10 minutes and allow four attempts. Unverified codes receive a $0.05 verification fee refund; the SMS delivery charge still applies.

Connector responses in the Management API now include `managedVerificationLimits`. For SMS connectors that send and verify codes, this field reports the code lifetime in seconds (`expirationDuration`) and the maximum number of attempts (`maxRetryAttempts`). For other connectors, it is `null`.

Connector authors can implement `ManagedSmsConnector` to send and check codes through a provider. When narrowing `AllConnector` to `ConnectorType.Sms`, check `'sendMessage' in connector` or `'managedVerification' in connector` before calling the corresponding method. Existing `SmsConnector` implementations can keep using `sendMessage`.

`@logto/connector-kit` no longer exports `DemoConnector.Sms` (`logto-sms`). Use `ServiceConnector.Sms` (`logto-sms-service`) to identify the built-in SMS service.
