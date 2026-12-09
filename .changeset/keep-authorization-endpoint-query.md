---
"@logto/connector-oauth": patch
"@logto/connector-oidc": patch
"@logto/core": patch
---

keep the query of the authorization endpoint when redirecting to the identity provider

Authorization endpoints that already contain a query, such as the Azure AD B2C endpoint `https://contoso.b2clogin.com/contoso.onmicrosoft.com/oauth2/v2.0/authorize?p=B2C_1_signin`, produced an authorization URL with a second `?`, so the provider did not receive `response_type` and the other parameters as expected. The generic OAuth 2.0 and OIDC social connectors and the OIDC enterprise SSO connector now add their parameters to the existing query.
