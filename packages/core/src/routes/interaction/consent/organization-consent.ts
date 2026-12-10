import { UserScope } from '@logto/core-kit';
import { type PublicOrganization } from '@logto/schemas';

import { readOptionalQueryString } from '#src/oidc/utils.js';
import type Libraries from '#src/tenants/Libraries.js';
import type Queries from '#src/tenants/Queries.js';

import {
  assertOrganizationMembership,
  getRequestedResourceIndicators,
  parseRequestedScopes,
  resolveOrganizationConsentScopes,
} from './organization-consent-scopes.js';

/**
 * Resolve Bound or Picker organization consent state without live-role queries.
 * Picker Mode populates scopes only for the initial org to avoid N×org query fan-out.
 */
export const resolveOrganizationConsentInfo = async ({
  queries,
  libraries,
  applicationId,
  userId,
  requestedScope,
  requestedResource,
  boundOrganizationIdParam,
}: {
  queries: Queries;
  libraries: Libraries;
  applicationId: string;
  userId: string;
  requestedScope: unknown;
  requestedResource: unknown;
  boundOrganizationIdParam: unknown;
}): Promise<{
  organizationId?: string;
  organizations: PublicOrganization[];
}> => {
  const requestedScopes = parseRequestedScopes(requestedScope);

  if (!requestedScopes.includes(UserScope.Organizations)) {
    return { organizations: [] };
  }

  const requestedResourceIndicators = getRequestedResourceIndicators(requestedResource);
  const boundOrganizationId = readOptionalQueryString(boundOrganizationIdParam);

  if (boundOrganizationId) {
    await assertOrganizationMembership(queries, boundOrganizationId, userId);

    const [organization, scopesInfo] = await Promise.all([
      queries.organizations.findById(boundOrganizationId),
      resolveOrganizationConsentScopes({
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

  const initialScopesInfo = await resolveOrganizationConsentScopes({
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
