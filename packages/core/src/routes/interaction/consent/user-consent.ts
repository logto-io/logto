import { isBuiltInApplicationId, type MissingResourceScopes } from '@logto/schemas';

import {
  getRequestedResourceIndicators,
  parseRequestedScopes,
  toConsentedResourceScopes,
} from '#src/oidc/organization-consent-scopes.js';
import type Libraries from '#src/tenants/Libraries.js';
import type TenantContext from '#src/tenants/TenantContext.js';

type LegacyRequest = { scope: unknown; resource: unknown };

// Older pages send no section lists. A scope already in the Grant via an organization
// is absent from missingResourceScopes, so use the full request and current user config.
const getLegacyUserScopes = async (
  libraries: Libraries,
  applicationId: string,
  { scope, resource }: LegacyRequest
) => {
  const indicators = getRequestedResourceIndicators(resource);

  if (indicators.size === 0) {
    return [];
  }

  const requested = new Set(parseRequestedScopes(scope));
  const enabled =
    await libraries.applications.getApplicationUserConsentResourceScopes(applicationId);

  return enabled
    .filter(({ resource }) => indicators.has(resource.indicator))
    .map(({ resource, scopes }) => ({
      resource,
      scopes: scopes.filter(({ name }) => requested.has(name)),
    }));
};

/** Save the user section before its scopes are combined with organization scopes in the Grant. */
export const saveUserConsent = async (
  { queries, libraries }: TenantContext,
  applicationId: string,
  userId: string,
  approval: { userResourceScopes: readonly MissingResourceScopes[] } | LegacyRequest
) => {
  // The built-in device demo also prompts for consent but has no applications row.
  if (isBuiltInApplicationId(applicationId)) {
    return;
  }

  const scopes =
    'userResourceScopes' in approval
      ? approval.userResourceScopes
      : await getLegacyUserScopes(libraries, applicationId, approval);

  await queries.applications.userConsentUsers.upsertConsentedScopes({
    applicationId,
    userId,
    resourceScopes: toConsentedResourceScopes(scopes),
  });
};
