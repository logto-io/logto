---
"@logto/core": minor
"@logto/console": minor
"@logto/phrases": minor
---

add a switch to SAML enterprise SSO connectors that stops syncing the email from the SAML assertion

SAML assertions carry no email verification state, yet the email address the identity provider sent was always saved as a new user's primary email, and used to link a first-time sign-in to an existing account with that email on one of the connector's domains. Turn on "Disable email sync" in the connection settings of a SAML or Microsoft Entra ID (SAML) enterprise SSO connector, or set `disableEmailSync: true` in its `config` through the Management API, to stop both. A first-time sign-in is then never linked by email: it registers a new account without an email address, or is rejected when registration is disabled. The address is kept on the SSO identity `detail` as `unverifiedEmail`. Users already linked to the connector keep signing in to their own accounts, because they are matched by the identity provider's issuer and their NameID (or the attribute mapped to `id`), not by email. Make sure the identity provider sends a persistent NameID before turning the switch on: with a transient one, every sign-in counts as a first-time sign-in. The switch is off by default.
