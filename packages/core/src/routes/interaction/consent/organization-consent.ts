import { UserScope } from '@logto/core-kit';
import { type PublicOrganization } from '@logto/schemas';
import { conditional } from '@silverhand/essentials';

import { readOptionalQueryString } from '#src/oidc/utils.js';
import type Libraries from '#src/tenants/Libraries.js';
import type Queries from '#src/tenants/Queries.js';

import {
  assertOrganizationMembership,
  computeOrganizationConsentScopes,
  getEnabledOrganizationConsentConfig,
  getRequestedResourceIndicators,
  getValidRequestedOrganizationScopes,
  parseRequestedScopes,
} from './organization-consent-scopes.js';

/**
 * Resolve Bound or Picker organization consent state without live-role queries.
 *
 * Every returned organization carries its full consent state. The query count does not grow with
 * the number of organizations: Picker Mode loads all of the user's consent rows for the
 * application at once and computes each organization in memory.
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

  const boundOrganizationId = readOptionalQueryString(boundOrganizationIdParam);

  if (boundOrganizationId) {
    await assertOrganizationMembership(queries, boundOrganizationId, userId);
  }

  const [enabledConfig, organizations, consentRows] = await Promise.all([
    getEnabledOrganizationConsentConfig(libraries, applicationId),
    boundOrganizationId
      ? queries.organizations.findById(boundOrganizationId).then(({ id, name }) => [{ id, name }])
      : queries.organizations.relations.users.getOrganizationIdsAndNamesByUserId(userId),
    queries.applications.userConsentOrganizations.findConsents(
      applicationId,
      userId,
      boundOrganizationId
    ),
  ]);

  const requestedOrgConfig = getValidRequestedOrganizationScopes({
    enabledConfig,
    requestedScopes,
    requestedResourceIndicators: getRequestedResourceIndicators(requestedResource),
  });
  const consentRowMap = new Map(consentRows.map((row) => [row.organizationId, row]));

  return {
    ...conditional(boundOrganizationId && { organizationId: boundOrganizationId }),
    organizations: organizations
      .map(({ id, name }) => ({
        id,
        name,
        ...computeOrganizationConsentScopes({
          enabledConfig,
          requestedOrgConfig,
          consentRow: consentRowMap.get(id) ?? null,
        }),
      }))
      // Organizations whose stored consent already covers the request come first, so the initial
      // selection never connects a new organization or adds permissions without the user choosing it.
      .toSorted((orgA, orgB) => Number(orgA.isConsentRequired) - Number(orgB.isConsentRequired)),
  };
};
