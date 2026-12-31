# MailKite email connector

The official Logto connector for [MailKite](https://mailkite.dev) email service.

## Get started

MailKite is a developer email API for sending transactional mail and receiving inbound mail on your own domain. This connector uses the [MailKite send API](https://mailkite.dev/docs/sending) (`POST /v1/send`) to deliver Logto verification codes and notifications.

## Configure the connector

1. Create a MailKite account at [mailkite.dev](https://mailkite.dev) and add a domain with SPF and DKIM DNS records verified for sending.
2. Create an API key in the MailKite dashboard under **API keys**.
3. In Logto Console, go to **Connectors** → **Add connector** → **MailKite Email**.
4. Fill in the configuration:
   - **API Key**: your MailKite API key.
   - **Sender Email**: an address on the verified sending domain, e.g. `noreply@example.com`.
   - **Sender Name** (optional): the display name shown to recipients.
   - **Templates**: Handlebars-based email templates per usage type. The defaults cover sign-in, registration, password reset, organization invitation, permission validation, identifier binding, and MFA flows.

## Notes

- The `sender` address must be on a domain verified for sending in your MailKite account, otherwise the API rejects the request.
- Templates support `text/html` and `text/plain` content types, plus optional `sendFrom` and `replyTo` overrides in custom i18n templates.
- Set `replyTo` to an address on a domain configured to receive mail in MailKite to collect replies in the same account.
