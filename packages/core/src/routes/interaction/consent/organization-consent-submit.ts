import { UserScope } from '@logto/core-kit';
import { type ApprovedScopes, type ConsentedResourceScopes } from '@logto/schemas';
import { type ParameterizedContext } from 'koa';
import { type IRouterParamContext } from 'koa-router';
import { errors } from 'oidc-provider';

import { consent } from '#src/libraries/session/index.js';
import type { WithInteractionDetailsContext } from '#src/middleware/koa-interaction-details.js';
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
import { findResource } from '#src/oidc/resource.js';
import { readOptionalQueryString } from '#src/oidc/utils.js';
import { type ApplicationUserConsentOrganizationScopes } from '#src/queries/application-user-consent-organizations.js';
import type Queries from '#src/tenants/Queries.js';
import type TenantContext from '#src/tenants/TenantContext.js';
import assertThat from '#src/utils/assert-that.js';

import { getRequestedUserScopes, saveUserConsent } from './user-consent.js';

const { InvalidRequest, InvalidTarget } = errors;

const validateIncrementalOrganizationSelection = async ({
  queries,
  userId,
  organizationIds,
  boundOrganizationId,
  requestedScopes,
}: {
  queries: Queries;
  userId: string;
  organizationIds: string[];
  boundOrganizationId: string | undefined;
  requestedScopes: readonly string[];
}) => {
  if (!requestedScopes.includes(UserScope.Organizations)) {
    assertThat(
      organizationIds.length === 0,
      new InvalidRequest('organizations scope is required to consent organizations')
    );

    return;
  }

  if (boundOrganizationId) {
    assertThat(
      organizationIds.length === 1 && organizationIds[0] === boundOrganizationId,
      new InvalidRequest('organizationIds must match the bound organization_id')
    );

    return assertOrganizationMembership(queries, boundOrganizationId, userId);
  }

  if (organizationIds.length > 1) {
    throw new InvalidRequest('at most one organization can be consented at a time');
  }

  const [selectedOrganizationId] = organizationIds;

  if (selectedOrganizationId !== undefined) {
    assertThat(
      selectedOrganizationId.length > 0,
      new InvalidRequest('organizationId must be a non-empty string')
    );

    return assertOrganizationMembership(queries, selectedOrganizationId, userId);
  }

  const hasOrganizations =
    await queries.organizations.relations.users.hasOrganizationsByUserId(userId);

  assertThat(!hasOrganizations, new InvalidRequest('exactly one organization must be selected'));
};

const saveOrganizationConsent = async ({
  tenant: { queries, libraries },
  applicationId,
  userId,
  organizationIds,
  approvedScopes,
  requestedScopes,
  requestedResourceIndicators,
}: {
  tenant: TenantContext;
  applicationId: string;
  userId: string;
  organizationIds: string[];
  approvedScopes?: ConsentedResourceScopes;
  requestedScopes: readonly string[];
  requestedResourceIndicators: ReadonlySet<string>;
}): Promise<ApplicationUserConsentOrganizationScopes> => {
  if (!requestedScopes.includes(UserScope.Organizations)) {
    return {
      organizationScopes: [],
      resourceScopes: {},
    };
  }

  const enabledConfig = await getEnabledOrganizationConsentConfig(libraries, applicationId);
  const requestedOrgConfig = getValidRequestedOrganizationScopes({
    enabledConfig,
    requestedScopes,
    requestedResourceIndicators,
    // Even without a selection, the provider checks organization scopes on resume. Keep
    // them in the Grant without approving access to any organization.
    approvedScopes: organizationIds.length > 0 ? approvedScopes : undefined,
  });
  const requestedOrgPayload = toConsentedOrganizationScopePayload(requestedOrgConfig);

  // A legacy row with NULL scope columns stands for every app-enabled scope.
  const legacyNullFallback = toConsentedOrganizationScopePayload(enabledConfig);

  await queries.applications.userConsentOrganizations.upsertConsentedScopes(
    { applicationId, userId, organizationIds, ...requestedOrgPayload },
    legacyNullFallback
  );

  return requestedOrgPayload;
};

/** Save requested user and organization scopes for registered third-party applications. */
export const submitThirdPartyConsent = async <T extends IRouterParamContext>({
  ctx,
  tenant,
  applicationId,
  userId,
  organizationIds = [],
  organizationConsent,
  approvedScopes: submittedScopes,
  missingOIDCScope,
}: {
  ctx: ParameterizedContext<unknown, WithInteractionDetailsContext<T>>;
  tenant: TenantContext;
  applicationId: string;
  userId: string;
  organizationIds?: string[];
  organizationConsent?: boolean;
  approvedScopes?: ApprovedScopes;
  missingOIDCScope: string[];
}): Promise<string> => {
  const { provider, envSet, queries, libraries } = tenant;
  const {
    interactionDetails,
    interactionDetails: {
      params: { scope, resource, organization_id: boundOrganizationId },
    },
  } = ctx;
  const requestedScopes = parseRequestedScopes(scope);
  const requestedResourceIndicators = getRequestedResourceIndicators(resource);
  const approvedScopes = organizationConsent ? submittedScopes : undefined;

  // A deleted API disappears from the enabled scopes. Reject it before writing either approval.
  await Promise.all(
    [...requestedResourceIndicators].map(async (indicator) => {
      assertThat(
        await findResource(queries, indicator),
        new InvalidTarget(`resource with indicator ${indicator} not found`)
      );
    })
  );

  if (organizationConsent) {
    await validateIncrementalOrganizationSelection({
      queries,
      userId,
      organizationIds,
      boundOrganizationId: readOptionalQueryString(boundOrganizationId),
      requestedScopes,
    });
  } else if (organizationIds.length > 0) {
    // Older custom pages can select any number of organizations, including none.
    await libraries.applications.validateUserConsentOrganizationMembership(userId, organizationIds);
  }

  // Use the full request: the provider omits previously rejected scopes from the prompt,
  // and consent() clears those rejections only for scopes we grant again.
  const userResourceScopes = getApprovedUserResourceScopes(
    await getRequestedUserScopes(libraries, applicationId, {
      requestedScopes,
      requestedResourceIndicators,
    }),
    approvedScopes?.user
  );

  const requestedOrgScopes = await saveOrganizationConsent({
    tenant,
    applicationId,
    userId,
    organizationIds,
    approvedScopes: approvedScopes?.organization,
    requestedScopes,
    requestedResourceIndicators,
  });

  await saveUserConsent(queries, applicationId, userId, userResourceScopes);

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
