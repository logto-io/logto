# Sendery email connector

Send Logto verification codes and organization invitations using [Sendery](https://sendery.co/) published email templates.

## Configure Sendery

1. Create a Sendery project and configure its sending domain and sender.
2. Create and publish templates for the Logto flows you use. Verification templates need a `code` variable. Organization invitations need a separate template with a `link` variable.
3. Create a [project API key](https://sendery.co/en/docs/authentication). Use a Sandbox key to check configuration without delivering emails. Use a Live key and enable live sending on the project for real authentication emails.

Templates, subjects, sender details, and translations are managed in Sendery. This connector sends template keys and variables; it does not use the HTML templates or sender overrides from Logto's email template editor.

## Configure Logto

Select **Sendery Email** under **Connectors → Email and SMS connectors** and enter:

- **Project API Key**: the key for the Sendery project containing your templates.
- **Supported languages** (optional) accepts comma-separated language tags published for every configured template, such as `en, fr-CA, ja`. Leave it blank to use each template’s default language.
- **Templates**: mappings from Logto usage types to published Sendery template keys. Replace the example keys with your own.

For example:

```json
[
  { "usageType": "SignIn", "template": "logto-sign-in" },
  { "usageType": "Register", "template": "logto-register" },
  { "usageType": "ForgotPassword", "template": "logto-forgot-password" },
  { "usageType": "OrganizationInvitation", "template": "logto-organization-invitation" },
  { "usageType": "Generic", "template": "logto-generic" }
]
```

`SignIn`, `Register`, `ForgotPassword`, and `Generic` mappings are required. You can map multiple verification flows to the same Sendery template. Unmapped verification types, including MFA, use `Generic`. Organization invitations require their own mapping and never fall back to a verification-code template.

Use `{{ code }}` for verification codes and `{{ link }}` for invitation links. When available, you can also use `{{ application_name }}`, `{{ user_name }}`, `{{ organization_name }}`, and `{{ inviter_name }}`. Top-level text, numbers, booleans, and null values pass through unchanged and take precedence over these names. Objects and arrays are omitted.

Logto requests a translation only when the user's language matches a listed tag exactly, ignoring case. For example, `fr-CA` matches `fr-ca`. If only `fr` is listed, Sendery uses the template's default language.

Use Logto's connector test with a Sandbox key first, then test delivery to an address you control with a Live key. A successful API response means the request was accepted; check delivery in Sendery's email activity. Sandbox requests never deliver email and cannot complete a real email-verification flow.

[Send an email API reference](https://sendery.co/en/docs/send-email)
