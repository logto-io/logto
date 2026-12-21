---
"@logto/cli": minor
"@logto/console": minor
"@logto/core": minor
"@logto/phrases": minor
"@logto/schemas": minor
---

add fine-grained access control for the Management API

Machine-to-machine applications can now request granular built-in Management API permissions (such as `read:users`, `create:hooks`, `update:organizations`, and `delete:applications`) in addition to the existing `all` scope.

- **Scoped M2M authorization & enforcement**: Management API routes enforce least-privilege scope policies (defaulting undeclared write and privileged routes to `all`), mask sensitive credentials in scoped responses, and restrict code-execution fields (`customCss`, `customContent`, `customUiAssets`, `customUiCsp`) to `all`.
- **Console role configuration**: The role permission picker groups built-in Management API scopes into full-access, read-only, and write sections with inline descriptions and a one-click "Select all read-only scopes" shortcut, and clarifies multi-role scope union behavior on M2M assignment modals.
- **Database seeding & quota alignment**: New installations and existing tenants receive the built-in Management API scope catalog via `db seed` and database alterations without changing existing `all` grants, and built-in Management API scopes are excluded from `scopesPerRoleLimit`.

Upgrade note: the database alteration backfills the built-in Management API scope catalog onto every non-admin tenant's Management API resource. Before writing, it checks for existing custom Management API scopes (possible to create through the API before v1.16) whose names collide with built-in scopes—such as `read:users`—and that are already assigned to any role. If any such role grants exist, the alteration stops with an error listing sample `tenant:scope` pairs so legacy roles do not silently inherit built-in Management API capabilities. Revoke or remove those legacy role grants and rerun the alteration.
