import { UserScope } from '@logto/core-kit';
import { type ApprovedScopes, type ConsentedResourceScopes } from '@logto/schemas';
import { type ParameterizedContext } from 'koa';
import { type IRouterParamContext } from 'koa-router';
import { errors } from 'oidc-provider';

import { consent } from '#src/libraries/session/index.js';
import type { WithInteractionDetailsContext } from '#src/middleware/koa-interaction-details.js';
import { mergeResourceScopeRecords } from '#src/oidc/legacy-grant-rejection.js';
import {
  assertOrganizationMembership,
  buildIncrementalConsentResourceScopesToGrant,
  getApprovedUserResourceScopes,
  getEnabledOrganizationConsentConfig,
  getRequestedResourceIndicators,
  getValidRequestedOrganizationScopes,
  parseRequestedScopes,
  toConsentedOrganizationScopePayload,
} from '#src/oidc/organization-consent-scopes.js';
import { readOptionalQueryString } from '#src/oidc/utils.js';
import { type ApplicationUserConsentOrganizationScopes } from '#src/queries/application-user-consent-organizations.js';
import type Libraries from '#src/tenants/Libraries.js';
import type Queries from '#src/tenants/Queries.js';
import type TenantContext from '#src/tenants/TenantContext.js';
import assertThat from '#src/utils/assert-that.js';

import { findLegacyRejectedResourceScopes } from './organization-consent.js';
import { saveUserConsent } from './user-consent.js';
import { filterAndParseMissingResourceScopes } from './utils.js';

const { InvalidRequest } = errors;

const resolveSelectedOrganizationId = async ({
  queries,
  userId,
  organizationIds,
  boundOrganizationId,
}: {
  queries: Queries;
  userId: string;
  organizationIds: string[] | undefined;
  boundOrganizationId: string | undefined;
}): Promise<string | undefined> => {
  if (boundOrganizationId) {
    assertThat(
      organizationIds?.length === 1 && organizationIds[0] === boundOrganizationId,
      new InvalidRequest('organizationIds must match the bound organization_id')
    );

    await assertOrganizationMembership(queries, boundOrganizationId, userId);

    return boundOrganizationId;
  }

  if (organizationIds && organizationIds.length > 1) {
    throw new InvalidRequest('at most one organization can be consented at a time');
  }

  const selectedOrganizationId = organizationIds?.[0];

  if (selectedOrganizationId !== undefined) {
    assertThat(
      selectedOrganizationId.length > 0,
      new InvalidRequest('organizationId must be a non-empty string')
    );

    await assertOrganizationMembership(queries, selectedOrganizationId, userId);

    return selectedOrganizationId;
  }

  const hasOrganizations =
    await queries.organizations.relations.users.hasOrganizationsByUserId(userId);

  assertThat(!hasOrganizations, new InvalidRequest('exactly one organization must be selected'));

  return undefined;
};

const validateAndPersistOrganizationConsent = async ({
  queries,
  libraries,
  applicationId,
  userId,
  organizationIds,
  approvedScopes,
  requestedScope,
  requestedResource,
  boundOrganizationIdParam,
}: {
  queries: Queries;
  libraries: Libraries;
  applicationId: string;
  userId: string;
  organizationIds: string[] | undefined;
  approvedScopes?: ConsentedResourceScopes;
  requestedScope: unknown;
  requestedResource: unknown;
  boundOrganizationIdParam: unknown;
}): Promise<ApplicationUserConsentOrganizationScopes> => {
  const requestedScopes = parseRequestedScopes(requestedScope);

  if (!requestedScopes.includes(UserScope.Organizations)) {
    assertThat(
      !organizationIds?.length,
      new InvalidRequest('organizations scope is required to consent organizations')
    );

    return {
      organizationScopes: [],
      resourceScopes: {},
    };
  }

  const selectedOrganizationId = await resolveSelectedOrganizationId({
    queries,
    userId,
    organizationIds,
    boundOrganizationId: readOptionalQueryString(boundOrganizationIdParam),
  });
  const enabledConfig = await getEnabledOrganizationConsentConfig(libraries, applicationId);
  const requestedOrgConfig = getValidRequestedOrganizationScopes({
    enabledConfig,
    requestedScopes,
    requestedResourceIndicators: getRequestedResourceIndicators(requestedResource),
    // With no memberships there is no organization section. The provider still checks these
    // scopes on resume, so keep them in the Grant only, or consent would reopen indefinitely.
    approvedScopes: selectedOrganizationId ? approvedScopes : undefined,
  });
  const requestedOrgPayload = toConsentedOrganizationScopePayload(requestedOrgConfig);

  if (selectedOrganizationId) {
    // A legacy row with NULL scope columns stands for every app-enabled scope, so keep them when merging.
    const legacyNullFallback = toConsentedOrganizationScopePayload(enabledConfig);

    await queries.applications.userConsentOrganizations.upsertConsentedScopes(
      {
        applicationId,
        userId,
        organizationId: selectedOrganizationId,
        ...requestedOrgPayload,
      },
      legacyNullFallback
    );
  }

  return requestedOrgPayload;
};

/**
 * Validate and submit single-organization incremental consent for a registered third-party
 * application, merging requested org scopes into `application_user_consent_organizations` and
 * granting only the current valid request to the session `Grant` without writing `Grant.rejected`.
 */
export const submitIncrementalOrganizationConsent = async <T extends IRouterParamContext>({
  ctx,
  tenant,
  applicationId,
  userId,
  organizationIds,
  approvedScopes,
  missingOIDCScope,
  allMissingResourceScopes,
}: {
  ctx: ParameterizedContext<unknown, WithInteractionDetailsContext<T>>;
  tenant: TenantContext;
  applicationId: string;
  userId: string;
  organizationIds: string[] | undefined;
  approvedScopes?: ApprovedScopes;
  missingOIDCScope: string[];
  allMissingResourceScopes: Record<string, string[]>;
}): Promise<string> => {
  const { provider, envSet, queries, libraries } = tenant;
  const {
    interactionDetails,
    interactionDetails: {
      params: { scope, resource, organization_id: boundOrganizationId },
    },
  } = ctx;

  // Also grant the requested scopes a pre-launch consent rejected; `consent()` then clears them
  // from `Grant.rejected`. Remove with `#src/oidc/legacy-grant-rejection.js`.
  const legacyRejectedResourceScopes = await findLegacyRejectedResourceScopes(
    provider,
    interactionDetails
  );

  // Resolve user-level scopes first: this throws when a requested resource was deleted, and a failed
  // submission must not leave the organization consent row written.
  const missingUserResourceScopes = await filterAndParseMissingResourceScopes({
    resourceScopes: mergeResourceScopeRecords(
      allMissingResourceScopes,
      legacyRejectedResourceScopes
    ),
    envSet,
    queries,
    libraries,
    userId,
    applicationId,
  });

  const requestedOrgScopes = await validateAndPersistOrganizationConsent({
    queries,
    libraries,
    applicationId,
    userId,
    organizationIds,
    approvedScopes: approvedScopes?.organization,
    requestedScope: scope,
    requestedResource: resource,
    boundOrganizationIdParam: boundOrganizationId,
  });

  const userResourceScopes = getApprovedUserResourceScopes(
    missingUserResourceScopes,
    approvedScopes?.user
  );
  await saveUserConsent(tenant, applicationId, userId, { userResourceScopes });

  const resourceScopesToGrant = buildIncrementalConsentResourceScopesToGrant({
    userResourceScopes,
    requestedOrgScopes,
  });

  return consent({
    ctx,
    provider,
    envSet,
    queries,
    interactionDetails,
    missingOIDCScopes: missingOIDCScope,
    resourceScopesToGrant,
    resourceScopesToReject: {},
    markAppLevelAccessControlChecked: true,
  });
};
