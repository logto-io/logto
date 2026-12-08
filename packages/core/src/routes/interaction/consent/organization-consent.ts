import { UserScope } from '@logto/core-kit';
import {
  type ConsentInfoResponse,
  type PublicOrganization,
  publicUserInfoGuard,
} from '@logto/schemas';
import { conditional } from '@silverhand/essentials';
import { type Provider } from 'oidc-provider';

import RequestError from '#src/errors/RequestError/index.js';
import {
  getLegacyRejectedResourceScopesForRequest,
  mergeResourceScopeRecords,
} from '#src/oidc/legacy-grant-rejection.js';
import type Libraries from '#src/tenants/Libraries.js';
import type Queries from '#src/tenants/Queries.js';
import type TenantContext from '#src/tenants/TenantContext.js';
import assertThat from '#src/utils/assert-that.js';

import {
  computeOrganizationConsentScopes,
  getEnabledOrganizationConsentConfig,
  getRequestedResourceIndicators,
  getValidRequestedOrganizationScopes,
  parseBoundOrganizationId,
  parseRequestedScopes,
} from './organization-consent-scopes.js';
import { filterAndParseMissingResourceScopes } from './utils.js';

export const assertOrganizationMembership = async (
  queries: Queries,
  organizationId: string,
  userId: string
) => {
  const isMember = await queries.organizations.relations.users.exists({
    organizationId,
    userId,
  });

  assertThat(isMember, new RequestError({ code: 'organization.require_membership', status: 403 }));
};

const resolveOrganizationConsentInfo = async ({
  queries,
  libraries,
  applicationId,
  userId,
  requestedScopes,
  requestedResourceIndicators,
  boundOrganizationIdParam,
  legacyRejectedResourceScopes,
}: {
  queries: Queries;
  libraries: Libraries;
  applicationId: string;
  userId: string;
  requestedScopes: readonly string[];
  requestedResourceIndicators: ReadonlySet<string>;
  boundOrganizationIdParam: unknown;
  legacyRejectedResourceScopes: Readonly<Record<string, readonly string[]>>;
}): Promise<{
  organizationId?: string;
  organizations: PublicOrganization[];
}> => {
  if (!requestedScopes.includes(UserScope.Organizations)) {
    return { organizations: [] };
  }

  const boundOrganizationId = parseBoundOrganizationId(boundOrganizationIdParam);

  if (boundOrganizationId) {
    await assertOrganizationMembership(queries, boundOrganizationId, userId);

    const [organization, enabledConfig, consentRow] = await Promise.all([
      queries.organizations.findById(boundOrganizationId),
      getEnabledOrganizationConsentConfig(libraries, applicationId),
      queries.applications.userConsentOrganizations.findConsent({
        applicationId,
        userId,
        organizationId: boundOrganizationId,
      }),
    ]);

    const requestedOrgConfig = getValidRequestedOrganizationScopes({
      enabledConfig,
      requestedScopes,
      requestedResourceIndicators,
    });
    const scopesInfo = computeOrganizationConsentScopes({
      enabledConfig,
      requestedOrgConfig,
      consentRow,
      legacyRejectedResourceScopes,
    });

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

  const [enabledConfig, consentRow] = await Promise.all([
    getEnabledOrganizationConsentConfig(libraries, applicationId),
    queries.applications.userConsentOrganizations.findConsent({
      applicationId,
      userId,
      organizationId: initialOrganization.id,
    }),
  ]);

  const requestedOrgConfig = getValidRequestedOrganizationScopes({
    enabledConfig,
    requestedScopes,
    requestedResourceIndicators,
  });
  const initialScopesInfo = computeOrganizationConsentScopes({
    enabledConfig,
    requestedOrgConfig,
    consentRow,
    legacyRejectedResourceScopes,
  });

  return {
    organizations: [
      { id: initialOrganization.id, name: initialOrganization.name, ...initialScopesInfo },
      ...restOrganizations,
    ],
  };
};

export const buildIncrementalConsentInfoResponse = async ({
  provider,
  envSet,
  queries,
  libraries,
  application,
  applicationId,
  userId,
  grantId,
  redirectUri,
  requestedScope,
  requestedResource,
  boundOrganizationIdParam,
  missingOIDCScope,
  allMissingResourceScopes,
}: {
  provider: Provider;
  envSet: TenantContext['envSet'];
  queries: Queries;
  libraries: Libraries;
  application: ConsentInfoResponse['application'];
  applicationId: string;
  userId: string;
  grantId: string | undefined;
  redirectUri: unknown;
  requestedScope: unknown;
  requestedResource: unknown;
  boundOrganizationIdParam: unknown;
  missingOIDCScope: string[] | undefined;
  allMissingResourceScopes: Record<string, string[]>;
}): Promise<ConsentInfoResponse> => {
  const requestedScopes = parseRequestedScopes(requestedScope);
  const requestedResourceIndicators = getRequestedResourceIndicators(
    requestedResource,
    allMissingResourceScopes
  );
  // DEV: Incremental organization consent — surface healable legacy Grant.rejected scopes.
  const existingGrant = conditional(grantId && (await provider.Grant.find(grantId)));
  const legacyRejectedResourceScopes = getLegacyRejectedResourceScopesForRequest({
    grant: existingGrant,
    requestedScopes: new Set(requestedScopes),
    requestedResourceIndicators,
  });
  const mergedMissingResourceScopes = mergeResourceScopeRecords(
    allMissingResourceScopes,
    legacyRejectedResourceScopes
  );

  const { organizationId, organizations } = await resolveOrganizationConsentInfo({
    queries,
    libraries,
    applicationId,
    userId,
    requestedScopes,
    requestedResourceIndicators,
    boundOrganizationIdParam,
    legacyRejectedResourceScopes,
  });

  const [userInfo, missingResourceScopes] = await Promise.all([
    queries.users.findUserById(userId),
    filterAndParseMissingResourceScopes({
      resourceScopes: mergedMissingResourceScopes,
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
