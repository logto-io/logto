import { UserScope } from '@logto/core-kit';
import {
  type OrganizationConsentScopesResponse,
  organizationConsentScopesResponseGuard,
} from '@logto/schemas';
import type Router from 'koa-router';
import { type IRouterParamContext } from 'koa-router';
import { errors } from 'oidc-provider';
import { z } from 'zod';

import { EnvSet } from '#src/env-set/index.js';
import { getMissingScopes } from '#src/libraries/session/index.js';
import koaAppAccessControl from '#src/middleware/koa-app-access-control.js';
import koaGuard from '#src/middleware/koa-guard.js';
import type { WithInteractionDetailsContext } from '#src/middleware/koa-interaction-details.js';
import { shouldTreatAsCimdClient } from '#src/oidc/cimd/index.js';
import { isThirdPartyApplication } from '#src/oidc/resource.js';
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
import { assertOrganizationMembership } from './organization-consent.js';

const { InvalidClient, InvalidRequest } = errors;

export const registerOrganizationConsentRoutes = <T extends IRouterParamContext>(
  router: Router<unknown, WithInteractionDetailsContext<T>>,
  consentPath: string,
  { envSet, queries, libraries }: TenantContext
) => {
  // DEV: Incremental organization consent
  if (!EnvSet.values.isDevFeaturesEnabled) {
    return;
  }

  router.get(
    `${consentPath}/organizations/:organizationId`,
    koaGuard({
      params: z.object({ organizationId: z.string().min(1) }),
      status: [200, 400, 403],
      response: organizationConsentScopesResponseGuard,
    }),
    koaAppAccessControl(envSet, libraries),
    async (ctx, next) => {
      const {
        interactionDetails,
        guard: {
          params: { organizationId },
        },
      } = ctx;

      const {
        session,
        params: { client_id: clientId, scope, resource, organization_id: boundOrganizationId },
        prompt,
      } = interactionDetails;

      assertThat(session, 'session.not_found');

      assertThat(
        clientId && typeof clientId === 'string',
        new InvalidClient('client must be available')
      );

      const treatAsCimdClient = shouldTreatAsCimdClient(envSet, clientId);

      assertThat(
        !treatAsCimdClient && (await isThirdPartyApplication(queries, clientId)),
        new InvalidRequest(
          'organization consent scopes endpoint is only available for registered third-party applications'
        )
      );

      const requestedScopes = parseRequestedScopes(scope);

      assertThat(
        requestedScopes.includes(UserScope.Organizations),
        new InvalidRequest('organizations scope is required')
      );

      const parsedBoundOrganizationId = parseBoundOrganizationId(boundOrganizationId);

      assertThat(
        !parsedBoundOrganizationId || parsedBoundOrganizationId === organizationId,
        new InvalidRequest('organizationId does not match the bound organization_id')
      );

      await assertOrganizationMembership(queries, organizationId, session.accountId);

      const { missingResourceScopes: allMissingResourceScopes = {} } = getMissingScopes(prompt);
      const [enabledConfig, consentRow] = await Promise.all([
        getEnabledOrganizationConsentConfig(libraries, clientId),
        queries.applications.userConsentOrganizations.findConsent({
          applicationId: clientId,
          userId: session.accountId,
          organizationId,
        }),
      ]);

      const requestedOrgConfig = getValidRequestedOrganizationScopes({
        enabledConfig,
        requestedScopes,
        requestedResourceIndicators: getRequestedResourceIndicators(
          resource,
          allMissingResourceScopes
        ),
      });

      ctx.body = computeOrganizationConsentScopes({
        enabledConfig,
        requestedOrgConfig,
        consentRow,
      }) satisfies OrganizationConsentScopesResponse;

      return next();
    }
  );
};
