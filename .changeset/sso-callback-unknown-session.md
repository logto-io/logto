---
"@logto/experience": patch
---

fix the social and enterprise SSO callback landing on an unusable sign-in page when the session has expired

When the user came back from the identity provider after the interaction had expired, the callback page navigated to the hosted sign-in page on the client side. That page cannot work without a session, and the unknown session redirect URL of the sign-in experience was ignored. The callback now leaves through the same path as any other arrival without a session: the unknown session redirect URL when one is set, the unknown session page otherwise.
