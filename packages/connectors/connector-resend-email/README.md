# Resend email connector

The official Logto connector for [Resend](https://resend.com) email service.

## Get started

Resend is a modern email API for sending transactional and marketing emails. This connector uses the [Resend Emails API](https://resend.com/docs/api-reference/emails/send-email) to deliver Logto verification codes and notifications.

## Configure the connector

1. Create a Resend account at [resend.com](https://resend.com) and verify your sending domain.
2. Create an API key in the Resend dashboard under **API Keys**.
3. In Logto Console, go to **Connectors** → **Add connector** → **Resend Email**.
4. Fill in the configuration:
   - **API Key**: your Resend API key.
   - **Sender Email**: the verified sender address, e.g. `noreply@example.com`.
   - **Sender Name** (optional): the display name shown to recipients.
   - **Templates**: Handlebars-based email templates per usage type. The defaults cover sign-in, registration, password reset, organization invitation, permission validation, identifier binding, and MFA flows.

## Notes

- The `sender` address must belong to a domain verified in your Resend account, otherwise Resend rejects the request.
- Templates support `text/html` and `text/plain` content types, plus optional `sendFrom` and `replyTo` overrides in custom i18n templates.
