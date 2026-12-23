import { UserScope } from '@logto/core-kit';
import {
  approvedScopesGuard,
  type ConsentInfoResponse,
  consentInfoResponseGuard,
  Organizations,
  publicUserInfoGuard,
} from '@logto/schemas';
import { conditional } from '@silverhand/essentials';
import type Router from 'koa-router';
import { type IRouterParamContext } from 'koa-router';
import { errors } from 'oidc-provider';
import { z } from 'zod';

import { EnvSet } from '#src/env-set/index.js';
import { consent, getMissingScopes } from '#src/libraries/session/index.js';
import koaAppAccessControl from '#src/middleware/koa-app-access-control.js';
import koaGuard from '#src/middleware/koa-guard.js';
import type { WithInteractionDetailsContext } from '#src/middleware/koa-interaction-details.js';
import { shouldTreatAsCimdClient } from '#src/oidc/cimd/index.js';
import { mergeResourceScopeRecords } from '#src/oidc/legacy-grant-rejection.js';
import { resolveIsThirdPartyApplication } from '#src/oidc/resource.js';
import type TenantContext from '#src/tenants/TenantContext.js';
import assertThat from '#src/utils/assert-that.js';

import { interactionPrefix } from '../const.js';

import { getConsentApplicationDisplayData } from './application-display.js';
import { submitIncrementalOrganizationConsent } from './organization-consent-submit.js';
import {
  findLegacyRejectedResourceScopes,
  resolveOrganizationConsentInfo,
} from './organization-consent.js';
import { saveUserConsent } from './user-consent.js';
import {
  buildResourceScopesToGrant,
  buildResourceScopesToReject,
  filterAndParseMissingResourceScopes,
  revalidateConsentClient,
  saveUserConsentOrganizations,
} from './utils.js';

const { InvalidClient, InvalidRedirectUri } = errors;

const consentBodyGuard = z.object({
  organizationIds: z.string().array().optional(),
  organizationConsent: z.boolean().optional(),
  approvedScopes: approvedScopesGuard.optional(),
});

export default function consentRoutes<T extends IRouterParamContext>(
  router: Router<unknown, WithInteractionDetailsContext<T>>,
  tenant: TenantContext
) {
  const { provider, envSet, queries, libraries } = tenant;
  const consentPath = `${interactionPrefix}/consent`;

  // DEV: Incremental organization consent
  const body: z.ZodType<z.infer<typeof consentBodyGuard>> = EnvSet.values.isDevFeaturesEnabled
    ? consentBodyGuard
    : consentBodyGuard.omit({ approvedScopes: true });

  router.post(
    consentPath,
    koaGuard({
      body,
      status: [200, 400, 403, 422],
    }),
    koaAppAccessControl(envSet, libraries),
    async (ctx, next) => {
      const {
        interactionDetails,
        guard: {
          body: { organizationIds, organizationConsent, approvedScopes },
        },
      } = ctx;

      const {
        session,
        params: { client_id: applicationId, redirect_uri: redirectUri, scope, resource },
        prompt,
      } = interactionDetails;

      assertThat(session, 'session.not_found');

      assertThat(
        applicationId && typeof applicationId === 'string',
        new InvalidClient('client must be available')
      );

      const { accountId: userId } = session;

      const treatAsCimdClient = shouldTreatAsCimdClient(envSet, applicationId);

      const { missingOIDCScope = [], missingResourceScopes: allMissingResourceScopes = {} } =
        getMissingScopes(prompt);

      await revalidateConsentClient({
        provider,
        queries,
        applicationId,
        treatAsCimdClient,
        redirectUri,
        requestedScope: scope,
        missingOIDCScope,
      });

      // DEV: Incremental organization consent
      const isIncrementalConsentEnabled =
        EnvSet.values.isDevFeaturesEnabled &&
        !treatAsCimdClient &&
        (await resolveIsThirdPartyApplication(queries, applicationId));

      if (isIncrementalConsentEnabled && organizationConsent === true) {
        ctx.body = {
          redirectTo: await submitIncrementalOrganizationConsent({
            ctx,
            tenant,
            applicationId,
            userId,
            organizationIds,
            approvedScopes,
            missingOIDCScope,
            allMissingResourceScopes,
          }),
        };

        return next();
      }

      // Grant the organizations to the application if the user has selected the organizations
      await saveUserConsentOrganizations({
        queries,
        libraries,
        applicationId,
        userId,
        organizationIds,
        treatAsCimdClient,
      });

      /* === Rebuild resource scopes === */
      // The resource scopes saved in the prompt details lost the organization information.
      // Instead of trust the front-end's submission, we choose to find the organizations and build the resource scopes again,
      // to ensure the scopes are correct.

      /**
       * A CIMD authorization is served by its own grant alone, so the just-validated selection
       * is its whole organization set; registered applications re-query the cross-grant relation.
       */
      const organizations = treatAsCimdClient
        ? await Promise.all(
            (organizationIds ?? []).map(async (organizationId) =>
              queries.organizations.findById(organizationId)
            )
          )
        : await queries.applications.userConsentOrganizations
            .getEntities(Organizations, { applicationId, userId })
            .then(([, entities]) => entities);

      // The missingResourceScopes from the prompt details are from `getResourceServerInfo`,
      // which contains resource scopes and organization resource scopes.
      // We need to separate the organization resource scopes from the resource scopes.
      // The "scopes" in `missingResourceScopes` do not have "id", so we have to rebuild the scopes list.
      const missingResourceScopes = await filterAndParseMissingResourceScopes({
        resourceScopes: allMissingResourceScopes,
        envSet,
        queries,
        libraries,
        userId,
        applicationId,
      });

      const organizationsWithMissingResourceScopes = await Promise.all(
        organizations.map(async ({ name, id }) => ({
          name,
          id,
          missingResourceScopes: await filterAndParseMissingResourceScopes({
            resourceScopes: allMissingResourceScopes,
            envSet,
            queries,
            libraries,
            userId,
            organizationId: id,
            applicationId,
          }),
        }))
      );
      /* === End rebuild resource scopes === */

      const resourceScopesToGrant = buildResourceScopesToGrant(
        missingResourceScopes,
        organizationsWithMissingResourceScopes
      );

      const resourceScopesToReject = buildResourceScopesToReject(
        allMissingResourceScopes,
        resourceScopesToGrant,
        treatAsCimdClient
      );

      if (isIncrementalConsentEnabled) {
        await saveUserConsent(tenant, applicationId, userId, { scope, resource });
      }

      const redirectTo = await consent({
        ctx,
        provider,
        envSet,
        queries,
        interactionDetails,
        missingOIDCScopes: missingOIDCScope,
        resourceScopesToGrant,
        resourceScopesToReject,
        markAppLevelAccessControlChecked: true,
        cimdOrganizationId: conditional(treatAsCimdClient && organizationIds?.[0]),
      });

      ctx.body = { redirectTo };

      return next();
    }
  );

  /**
   * Get the consent info for the experience consent page.
   */
  router.get(
    consentPath,
    koaGuard({
      status: [200, 400, 403],
      response: consentInfoResponseGuard,
    }),
    koaAppAccessControl(envSet, libraries),
    async (ctx, next) => {
      const { interactionDetails } = ctx;

      const {
        session,
        params: {
          client_id: clientId,
          redirect_uri: redirectUri,
          scope,
          resource,
          organization_id: boundOrganizationId,
        },
        prompt,
      } = interactionDetails;

      assertThat(session, 'session.not_found');

      assertThat(
        clientId && typeof clientId === 'string',
        new InvalidClient('client must be available')
      );

      const { accountId } = session;

      const treatAsCimdClient = shouldTreatAsCimdClient(envSet, clientId);

      const { application, isDeviceFlowApplication, isThirdParty } =
        await getConsentApplicationDisplayData({
          provider,
          queries,
          clientId,
          treatAsCimdClient,
        });

      if (!isDeviceFlowApplication) {
        assertThat(
          redirectUri && typeof redirectUri === 'string',
          new InvalidRedirectUri('redirect_uri must be available')
        );
      }

      /**
       * Authorization already validated the value against the same client, so a failing check
       * here means the registered set changed mid-flow (for CIMD clients the metadata document
       * may refetch between authorization and consent); the consent screen must not vouch for
       * a redirect target the client no longer registers. Render-time only — issuance stays
       * guarded by the consent POST re-assert.
       */
      if (typeof redirectUri === 'string') {
        const client = await provider.Client.find(clientId);
        assertThat(client, new InvalidClient('client must be available'));
        assertThat(
          client.redirectUriAllowed(redirectUri),
          new InvalidRedirectUri('redirect_uri must match a registered redirect uri')
        );
      }

      const { missingOIDCScope, missingResourceScopes: allMissingResourceScopes = {} } =
        getMissingScopes(prompt);

      const resolveLegacyOrganizations = async () => {
        const organizations = missingOIDCScope?.includes(UserScope.Organizations)
          ? await queries.organizations.relations.users.getOrganizationsByUserId(accountId)
          : [];

        const organizationsWithMissingResourceScopes = await Promise.all(
          organizations.map(async ({ name, id }) => ({
            name,
            id,
            missingResourceScopes: await filterAndParseMissingResourceScopes({
              resourceScopes: allMissingResourceScopes,
              envSet,
              queries,
              libraries,
              userId: accountId,
              organizationId: id,
              applicationId: clientId,
            }),
          }))
        );

        return { organizations: organizationsWithMissingResourceScopes };
      };

      // DEV: Incremental organization consent
      const isIncrementalOrganizationConsent =
        EnvSet.values.isDevFeaturesEnabled && !treatAsCimdClient && isThirdParty;
      // Show the requested scopes a pre-launch consent rejected as missing again; remove with
      // `#src/oidc/legacy-grant-rejection.js`.
      const legacyRejectedResourceScopes = isIncrementalOrganizationConsent
        ? await findLegacyRejectedResourceScopes(provider, interactionDetails)
        : {};

      const [organizationConsentInfo, userInfo, missingResourceScopes] = await Promise.all([
        isIncrementalOrganizationConsent
          ? resolveOrganizationConsentInfo({
              queries,
              libraries,
              applicationId: clientId,
              userId: accountId,
              requestedScope: scope,
              requestedResource: resource,
              boundOrganizationIdParam: boundOrganizationId,
              legacyRejectedResourceScopes,
            })
          : resolveLegacyOrganizations(),
        queries.users.findUserById(accountId),
        // The missingResourceScopes from the prompt details are from `getResourceServerInfo`,
        // which contains resource scopes and organization resource scopes.
        // We need to separate the organization resource scopes from the resource scopes.
        // The "scopes" in `missingResourceScopes` do not have "id", so we have to rebuild the scopes list.
        filterAndParseMissingResourceScopes({
          resourceScopes: mergeResourceScopeRecords(
            allMissingResourceScopes,
            legacyRejectedResourceScopes
          ),
          envSet,
          queries,
          libraries,
          userId: accountId,
          applicationId: clientId,
        }),
      ]);

      ctx.body = {
        application,
        user: publicUserInfoGuard.parse(userInfo),
        ...conditional(isIncrementalOrganizationConsent && { organizationConsent: true as const }),
        ...organizationConsentInfo,
        // Filter out the OIDC scopes that are not needed for the consent page.
        missingOIDCScope: missingOIDCScope?.filter(
          (scope) => scope !== 'openid' && scope !== 'offline_access'
        ),
        missingResourceScopes,
        // Device flow consent does not require a redirect_uri.
        redirectUri: typeof redirectUri === 'string' ? redirectUri : undefined,
      } satisfies ConsentInfoResponse;

      return next();
    }
  );
}
