---
"@logto/schemas": minor
"@logto/shared": minor
"@logto/core": minor
"@logto/experience": minor
"@logto/account": minor
"@logto/console": minor
"@logto/phrases": minor
"@logto/phrases-experience": minor
---

support per-organization incremental consent for registered third-party applications

Users can now authorize third-party applications for additional organizations or permissions without signing out, choosing an organization in picker mode or confirming a pre-selected organization in bound mode with new and already-approved permissions clearly separated. Consented organization scopes and organization API resource scopes are persisted per organization and enforced during token issuance to prevent cross-organization scope bleed, while role upgrades within already-approved scopes take effect automatically on refresh. Users and administrators can view connected organizations, revoke access for a single organization, or remove an entire third-party application authorization in Account Center and Console.
