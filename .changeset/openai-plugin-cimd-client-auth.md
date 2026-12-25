---
"@logto/core": patch
---

allow connecting an MCP server that uses Logto in the OpenAI plugin submission dashboard

The dashboard sends token requests without the client assertion that its client ID metadata document declares, so connecting failed with `invalid_client`. Logto now accepts these requests from the plugin clients of OpenAI (`https://chatgpt.com/oauth/{id}/client.json`) as public client requests. Requests with a client assertion are still verified, and other clients are not affected.

This also covers refresh requests, which PKCE does not protect, so Logto now rotates the refresh token of these clients on every refresh. This exception is temporary and will be removed once OpenAI signs these requests.
