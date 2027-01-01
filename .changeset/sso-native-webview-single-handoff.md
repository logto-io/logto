---
"@logto/experience": patch
---

stop Enterprise SSO sign-in in native webviews from also redirecting the webview to the IdP

When the experience page runs inside a native webview (the Logto native SDK), Enterprise SSO sign-in handed the authorization URL to the native SDK and then also redirected the webview itself to the same URL. This started a second, duplicate sign-in. It now only hands off to the native SDK, as social sign-in already does. Sign-in in a regular browser is unchanged.
