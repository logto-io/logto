# Logto CLI

## Bootstrap Management API access for a new OSS installation

Pass `--management-api-credentials-file` to `logto db seed`
or `logto init` to create a Management API M2M application during initial database seeding:

```sh
logto db seed --management-api-credentials-file /secure/logto-management.json
```

The destination's parent directory must already exist. The CLI creates a new file with mode
`0600` and refuses to overwrite existing files, including symbolic links. Paths are relative to
the current working directory, including when using `logto init`.

After the command exits successfully, the file contains:

```json
{ "appId": "<generated-app-id>", "appSecret": "<generated-app-secret>" }
```

The application belongs to the `default` tenant and has its Management API `all` permission.
Once Logto starts, use these credentials with the default tenant's `/oidc/token` endpoint,
`grant_type=client_credentials`, `resource=https://default.logto.app/api`, and `scope=all`.
Use your instance's endpoint for the token request; the resource indicator above remains the
same for OSS. See [Management API authentication](https://docs.logto.io/integrate-logto/interact-with-management-api).
An administrator account or Console session is not required for this bootstrap step.

Treat this file as an administrator credential. Move it into your secret manager and remove
the local copy when no longer needed. Manage or rotate the application's secret through
Console or the Management API.

This option only supports new OSS installations. It cannot be combined with `--cloud`,
`--test`, `--legacy-test-data`, or `init --skip-seed`. With `db seed --skip-when-exists`,
an existing database is skipped without creating, replacing, or retrieving credentials.

The CLI writes and flushes the file before committing the seed transaction. On a handled
seeding or file-write failure, the transaction rolls back and the CLI removes its output file.
Do not read the file until the command succeeds. After an abrupt process termination or an
ambiguous database connection failure, check the database state before retrying; the file
alone does not prove that seeding completed.
