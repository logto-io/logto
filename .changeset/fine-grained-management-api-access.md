---
"@logto/cli": minor
"@logto/console": minor
"@logto/core": minor
"@logto/phrases": minor
"@logto/schemas": minor
---

add fine-grained access control for the Management API

Machine-to-machine applications can now request granular built-in Management API permissions (`read:*`, `create:*`, `update:*`, `delete:*`) in addition to the existing `all` scope.

- **Scoped M2M authorization & enforcement**: Management API routes enforce least-privilege scope policies (defaulting undeclared write and privileged routes to `all`), mask sensitive credentials in scoped responses, and restrict code-execution fields (`customCss`, `customContent`, `customUiAssets`, `customUiCsp`) to `all`.
- **Console role configuration**: The role permission picker groups built-in Management API scopes into full-access, read-only, and write sections with inline descriptions and a one-click "Select all read-only scopes" shortcut, and clarifies multi-role scope union behavior on M2M assignment modals.
- **Database seeding & quota alignment**: New installations and existing tenants receive the built-in Management API scope catalog via `db seed` and database alterations without changing existing `all` grants, and built-in Management API scopes are excluded from `scopesPerRoleLimit`.
