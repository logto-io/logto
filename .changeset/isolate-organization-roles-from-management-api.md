---
"@logto/core": patch
"@logto/phrases": patch
---

prevent organization roles and organization-scoped tokens from granting Management API access

Organization roles are scoped to organization templates and were never meant to carry Logto Management API permissions, matching the existing guard on user roles:

- `POST /api/organization-roles`, `POST /api/organization-roles/:id/resource-scopes`, and `PUT /api/organization-roles/:id/resource-scopes` now reject scopes belonging to the tenant's Management API resource with `422 role.management_api_scopes_not_assignable_to_organization_role` (scopes with the same name on customer-defined API resources remain assignable, and `DELETE` remains allowed).
- OIDC scope resolution for organization roles now excludes Management API resources for both user and machine-to-machine tokens.
- Management API authentication now rejects access tokens carrying a non-empty string `organization_id` claim with `403 auth.forbidden`. Custom JWT scripts that inject a non-empty `organization_id` string into global Management API tokens will also be rejected.
