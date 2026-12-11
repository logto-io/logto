---
"@logto/core": patch
---

fix a memory leak when validating SAML responses for enterprise SSO connectors

Each SAML response validated by an enterprise SSO SAML connector kept memory that was never released, so instances with steady SAML sign-in traffic grew until they ran out of memory. SAML responses are still validated against the SAML 2.0 XML schemas, now with a validator that releases its memory after each response.
