---
"@logto/core": patch
---

allow connecting an MCP server that uses Logto in the OpenAI plugin submission dashboard

The dashboard sends token requests without the client assertion that its client ID metadata document declares, so connecting failed with `invalid_client`. Logto now accepts these requests from the plugin clients of OpenAI (`https://chatgpt.com/oauth/{id}/client.json`) as public client requests protected by PKCE. Requests with a client assertion are still verified, and other clients are not affected.
