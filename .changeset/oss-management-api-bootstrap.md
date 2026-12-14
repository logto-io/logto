---
'@logto/cli': minor
---

support automated Management API access setup for new OSS installations

Use `--management-api-credentials-file` with `logto db seed` or `logto init` to create a Management API M2M application in the default tenant and save its credentials to an owner-only JSON file. This allows installation scripts to create users and configure Logto without first signing in to Console.

Sample credentials file:

```json
{
  "appId": "<generated-app-id>",
  "appSecret": "<generated-app-secret>"
}
```

