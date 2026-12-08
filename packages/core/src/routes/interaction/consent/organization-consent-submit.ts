import { UserScope } from '@logto/core-kit';
import { conditional } from '@silverhand/essentials';
import { type ParameterizedContext } from 'koa';
import { type IRouterParamContext } from 'koa-router';
import { errors } from 'oidc-provider';

import { consent } from '#src/libraries/session/index.js';
import type { WithInteractionDetailsContext } from '#src/middleware/koa-interaction-details.js';
import {
  getLegacyRejectedResourceScopesForRequest,
  mergeResourceScopeRecords,
} from '#src/oidc/legacy-grant-rejection.js';
import { type ApplicationUserConsentOrganizationScopes } from '#src/queries/application-user-consent-organizations.js';
import type Libraries from '#src/tenants/Libraries.js';
import type Queries from '#src/tenants/Queries.js';
import type TenantContext from '#src/tenants/TenantContext.js';
import assertThat from '#src/utils/assert-that.js';

import {
  buildIncrementalConsentResourceScopesToGrant,
  getEnabledOrganizationConsentConfig,
  getRequestedResourceIndicators,
  getValidRequestedOrganizationScopes,
  parseBoundOrganizationId,
  parseRequestedScopes,
  toConsentedOrganizationScopePayload,
} from './organization-consent-scopes.js';
import { assertOrganizationMembership } from './organization-consent.js';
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
  requestedScope,
  requestedResource,
  boundOrganizationIdParam,
  allMissingResourceScopes,
}: {
  queries: Queries;
  libraries: Libraries;
  applicationId: string;
  userId: string;
  organizationIds: string[] | undefined;
  requestedScope: unknown;
  requestedResource: unknown;
  boundOrganizationIdParam: unknown;
  allMissingResourceScopes: Record<string, string[]>;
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
    boundOrganizationId: parseBoundOrganizationId(boundOrganizationIdParam),
  });
  const enabledConfig = await getEnabledOrganizationConsentConfig(libraries, applicationId);
  const requestedOrgConfig = getValidRequestedOrganizationScopes({
    enabledConfig,
    requestedScopes,
    requestedResourceIndicators: getRequestedResourceIndicators(
      requestedResource,
      allMissingResourceScopes
    ),
  });
  const requestedOrgPayload = toConsentedOrganizationScopePayload(requestedOrgConfig);

  if (selectedOrganizationId) {
    // DEV: Incremental organization consent — preserve legacy NULL rows' app-enabled scopes when merging.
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

export const submitIncrementalOrganizationConsent = async <T extends IRouterParamContext>({
  ctx,
  tenant: { provider, envSet, queries, libraries },
  applicationId,
  userId,
  organizationIds,
  missingOIDCScope,
  allMissingResourceScopes,
}: {
  ctx: ParameterizedContext<unknown, WithInteractionDetailsContext<T>>;
  tenant: TenantContext;
  applicationId: string;
  userId: string;
  organizationIds: string[] | undefined;
  missingOIDCScope: string[];
  allMissingResourceScopes: Record<string, string[]>;
}): Promise<string> => {
  const {
    interactionDetails,
    interactionDetails: {
      grantId,
      params: { scope, resource, organization_id: boundOrganizationId },
    },
  } = ctx;

  const requestedScopes = parseRequestedScopes(scope);
  const requestedResourceIndicators = getRequestedResourceIndicators(
    resource,
    allMissingResourceScopes
  );

  const requestedOrgScopes = await validateAndPersistOrganizationConsent({
    queries,
    libraries,
    applicationId,
    userId,
    organizationIds,
    requestedScope: scope,
    requestedResource: resource,
    boundOrganizationIdParam: boundOrganizationId,
    allMissingResourceScopes,
  });

  // DEV: Incremental organization consent — include healable personal legacy Grant.rejected scopes.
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

  const personalMissingResourceScopes = await filterAndParseMissingResourceScopes({
    resourceScopes: mergedMissingResourceScopes,
    envSet,
    queries,
    libraries,
    userId,
    applicationId,
  });

  const resourceScopesToGrant = buildIncrementalConsentResourceScopesToGrant({
    personalMissingResourceScopes,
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
    clearLegacyRejectedScopes: true,
    markAppLevelAccessControlChecked: true,
  });
};
