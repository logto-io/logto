---
"@logto/account": minor
"@logto/console": minor
"@logto/core": minor
"@logto/experience": minor
"@logto/phrases": minor
"@logto/phrases-experience": minor
"@logto/schemas": minor
"@logto/shared": minor
---

ask users to approve third-party app permissions for each organization they share

Third-party apps now keep a separate approval for each organization. For example, when Alice signs in to TaskBoard, a third-party project management app, and selects her Engineering organization, she approves the permissions TaskBoard requests for Engineering. TaskBoard can't use that approval for another organization or for tokens that aren't tied to an organization; each needs its own approval. Approvals add up: when TaskBoard later requests a permission Alice hasn't approved, the consent screen shows only that permission and keeps her earlier approvals. This also applies to a permission you enable for the app after this release, even if Alice's role already allows it.

Existing users may see the consent screen again when:

- An app requests an enabled API or organization permission that their earlier authorization lacked or rejected because they didn't have a role for it then.
- An app requests `organization_id` with the `urn:logto:scope:organizations` scope for an organization they haven't approved yet.
- An app requests an API permission for tokens that aren't tied to an organization, and the user hasn't approved it since this release.

**Security fix:** the last case closes a gap in earlier authorizations. They didn't record whether a permission was approved for an organization or for the user, so an approval given only for an organization could reach tokens that aren't tied to one. Authorizations created before this release no longer grant those user-level API permissions until the user approves them.

Until a user approves, `prompt=none` returns `consent_required`, so start an interactive authorization request. Refreshing a token never opens the consent screen: refreshed tokens leave out unapproved permissions. Tokens still require a role for each permission. Once a user approves a permission, gaining its role later doesn't require approval again. First-party apps and Client ID Metadata Document (CIMD) clients are unaffected.

Users can review and revoke this access themselves in Account Center, and admins can do so in the user details page of the Console. Revoking access to one organization keeps the app's other access. Revoking all access removes the app's user-level and organization approvals and its authorizations on every device. Access tokens already issued stay valid until they expire. The Account API adds `DELETE /api/my-account/applications/{applicationId}/consent-organizations/{organizationId}` and `DELETE /api/my-account/applications/{applicationId}`, the Management API adds `DELETE /api/applications/{id}/users/{userId}/consent`, and both grants list endpoints return `applicationConsents`.

#### Custom consent pages

Custom consent pages built on `GET /api/interaction/consent` and `POST /api/interaction/consent` should move to the new format. When the GET response includes `organizationConsent: true`, submit `organizationConsent: true` and `approvedScopes` with every user-level scope and every scope of the selected organization that the page shows, including previously approved ones from `consentedResourceScopes`. The built-in consent page already does this.

Pages that still use the old format keep working, but the format is deprecated, so move to the new format as soon as you can. We will announce it in advance before we remove support for the old format.
