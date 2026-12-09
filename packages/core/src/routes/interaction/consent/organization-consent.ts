import { UserScope } from '@logto/core-kit';
import {
  type ConsentInfoResponse,
  type PublicOrganization,
  publicUserInfoGuard,
} from '@logto/schemas';
import { conditional } from '@silverhand/essentials';

import { readOptionalQueryString } from '#src/oidc/utils.js';
import type Libraries from '#src/tenants/Libraries.js';
import type Queries from '#src/tenants/Queries.js';
import type TenantContext from '#src/tenants/TenantContext.js';

import {
  assertOrganizationMembership,
  computeOrganizationConsentScopes,
  getEnabledOrganizationConsentConfig,
  getRequestedResourceIndicators,
  getValidRequestedOrganizationScopes,
  parseRequestedScopes,
} from './organization-consent-scopes.js';
import { filterAndParseMissingResourceScopes } from './utils.js';

const resolveSingleOrganizationConsentScopes = async ({
  queries,
  libraries,
  applicationId,
  userId,
  organizationId,
  requestedScopes,
  requestedResourceIndicators,
}: {
  queries: Queries;
  libraries: Libraries;
  applicationId: string;
  userId: string;
  organizationId: string;
  requestedScopes: readonly string[];
  requestedResourceIndicators: ReadonlySet<string>;
}) => {
  const [enabledConfig, consentRow] = await Promise.all([
    getEnabledOrganizationConsentConfig(libraries, applicationId),
    queries.applications.userConsentOrganizations.findConsent(
      applicationId,
      userId,
      organizationId
    ),
  ]);

  return computeOrganizationConsentScopes({
    enabledConfig,
    requestedOrgConfig: getValidRequestedOrganizationScopes({
      enabledConfig,
      requestedScopes,
      requestedResourceIndicators,
    }),
    consentRow,
  });
};

const resolveOrganizationConsentInfo = async ({
  queries,
  libraries,
  applicationId,
  userId,
  requestedScope,
  requestedResource,
  boundOrganizationIdParam,
  allMissingResourceScopes,
}: {
  queries: Queries;
  libraries: Libraries;
  applicationId: string;
  userId: string;
  requestedScope: unknown;
  requestedResource: unknown;
  boundOrganizationIdParam: unknown;
  allMissingResourceScopes: Record<string, string[]>;
}): Promise<{
  organizationId?: string;
  organizations: PublicOrganization[];
}> => {
  const requestedScopes = parseRequestedScopes(requestedScope);

  if (!requestedScopes.includes(UserScope.Organizations)) {
    return { organizations: [] };
  }

  const requestedResourceIndicators = getRequestedResourceIndicators(
    requestedResource,
    allMissingResourceScopes
  );
  const boundOrganizationId = readOptionalQueryString(boundOrganizationIdParam);

  if (boundOrganizationId) {
    await assertOrganizationMembership(queries, boundOrganizationId, userId);

    const [organization, scopesInfo] = await Promise.all([
      queries.organizations.findById(boundOrganizationId),
      resolveSingleOrganizationConsentScopes({
        queries,
        libraries,
        applicationId,
        userId,
        organizationId: boundOrganizationId,
        requestedScopes,
        requestedResourceIndicators,
      }),
    ]);

    return {
      organizationId: boundOrganizationId,
      organizations: [{ id: organization.id, name: organization.name, ...scopesInfo }],
    };
  }

  const [userOrganizations, connectedOrganizationIds] = await Promise.all([
    queries.organizations.relations.users.getOrganizationIdsAndNamesByUserId(userId),
    queries.applications.userConsentOrganizations.findOrganizationIds(applicationId, userId),
  ]);

  if (userOrganizations.length === 0) {
    return { organizations: [] };
  }

  const connectedOrganizationIdSet = new Set(connectedOrganizationIds);
  const sortedOrganizations: PublicOrganization[] = userOrganizations
    .map(({ id, name }) => ({
      id,
      name,
      isConnected: connectedOrganizationIdSet.has(id),
    }))
    .toSorted((orgA, orgB) => Number(orgA.isConnected) - Number(orgB.isConnected));

  const [initialOrganization, ...restOrganizations] = sortedOrganizations;

  if (!initialOrganization) {
    return { organizations: [] };
  }

  const initialScopesInfo = await resolveSingleOrganizationConsentScopes({
    queries,
    libraries,
    applicationId,
    userId,
    organizationId: initialOrganization.id,
    requestedScopes,
    requestedResourceIndicators,
  });

  return {
    organizations: [
      { id: initialOrganization.id, name: initialOrganization.name, ...initialScopesInfo },
      ...restOrganizations,
    ],
  };
};

/**
 * Build the `GET /interaction/consent` response for registered third-party applications,
 * supporting Bound Mode (`organization_id` present) and Picker Mode (`organization_id` omitted)
 * without live-role queries for organization permissions.
 */
export const buildIncrementalConsentInfoResponse = async ({
  envSet,
  queries,
  libraries,
  application,
  applicationId,
  userId,
  redirectUri,
  requestedScope,
  requestedResource,
  boundOrganizationIdParam,
  missingOIDCScope,
  allMissingResourceScopes,
}: {
  envSet: TenantContext['envSet'];
  queries: Queries;
  libraries: Libraries;
  application: ConsentInfoResponse['application'];
  applicationId: string;
  userId: string;
  redirectUri: unknown;
  requestedScope: unknown;
  requestedResource: unknown;
  boundOrganizationIdParam: unknown;
  missingOIDCScope: string[] | undefined;
  allMissingResourceScopes: Record<string, string[]>;
}): Promise<ConsentInfoResponse> => {
  const { organizationId, organizations } = await resolveOrganizationConsentInfo({
    queries,
    libraries,
    applicationId,
    userId,
    requestedScope,
    requestedResource,
    boundOrganizationIdParam,
    allMissingResourceScopes,
  });

  const [userInfo, missingResourceScopes] = await Promise.all([
    queries.users.findUserById(userId),
    filterAndParseMissingResourceScopes({
      resourceScopes: allMissingResourceScopes,
      envSet,
      queries,
      libraries,
      userId,
      applicationId,
    }),
  ]);

  return {
    application,
    user: publicUserInfoGuard.parse(userInfo),
    ...conditional(organizationId && { organizationId }),
    organizations,
    // Filter out the OIDC scopes that are not needed for the consent page.
    missingOIDCScope: missingOIDCScope?.filter(
      (scope) => scope !== 'openid' && scope !== 'offline_access'
    ),
    missingResourceScopes,
    // Device flow consent does not require a redirect_uri.
    redirectUri: typeof redirectUri === 'string' ? redirectUri : undefined,
  };
};
