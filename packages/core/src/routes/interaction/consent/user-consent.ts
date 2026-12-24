import { type MissingResourceScopes } from '@logto/schemas';

import { type ResourceScopeRecord } from '#src/oidc/legacy-grant-rejection.js';
import {
  getRequestedResourceIndicators,
  parseRequestedScopes,
  toConsentedResourceScopes,
} from '#src/oidc/organization-consent-scopes.js';
import { computeUserConsentScopes } from '#src/oidc/user-consent-scopes.js';
import type Libraries from '#src/tenants/Libraries.js';
import type TenantContext from '#src/tenants/TenantContext.js';

import { filterAndParseMissingResourceScopes } from './utils.js';

type ResolveUserConsentInfoOptions = {
  userId: string;
  applicationId: string;
  isIncrementalConsentEnabled: boolean;
  requestedScope: unknown;
  requestedResource: unknown;
  allMissingResourceScopes: ResourceScopeRecord;
  legacyRejectedResourceScopes: ResourceScopeRecord;
};

/** Resolve the user section of the consent page, keeping prompt-based scopes for legacy clients. */
export const resolveUserConsentInfo = async (
  { queries, libraries, envSet }: TenantContext,
  {
    userId,
    applicationId,
    isIncrementalConsentEnabled,
    requestedScope,
    requestedResource,
    allMissingResourceScopes,
    legacyRejectedResourceScopes,
  }: ResolveUserConsentInfoOptions
) => {
  if (!isIncrementalConsentEnabled) {
    const missingResourceScopes = await filterAndParseMissingResourceScopes({
      resourceScopes: allMissingResourceScopes,
      envSet,
      queries,
      libraries,
      userId,
      applicationId,
    });
    return { missingResourceScopes };
  }

  const [enabledScopes, consent] = await Promise.all([
    libraries.applications.getApplicationUserConsentResourceScopes(applicationId),
    queries.applications.userConsentUsers.findConsent(applicationId, userId),
  ]);

  return computeUserConsentScopes({
    enabledScopes,
    requestedScopes: parseRequestedScopes(requestedScope),
    requestedResourceIndicators: getRequestedResourceIndicators(requestedResource),
    consentedScopes: consent?.resourceScopes ?? {},
    legacyRejectedResourceScopes,
  });
};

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
