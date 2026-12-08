import { UserScope } from '@logto/core-kit';
import {
  type ConsentInfoResponse,
  consentInfoResponseGuard,
  Organizations,
  publicUserInfoGuard,
} from '@logto/schemas';
import { conditional, deduplicate } from '@silverhand/essentials';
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
import { isThirdPartyApplication } from '#src/oidc/resource.js';
import type TenantContext from '#src/tenants/TenantContext.js';
import assertThat from '#src/utils/assert-that.js';

import { interactionPrefix } from '../const.js';

import { getConsentApplicationDisplayData } from './application-display.js';
import { registerOrganizationConsentRoutes } from './organization-consent-routes.js';
import { submitIncrementalOrganizationConsent } from './organization-consent-submit.js';
import { buildIncrementalConsentInfoResponse } from './organization-consent.js';
import {
  buildResourceScopesToReject,
  filterAndParseMissingResourceScopes,
  revalidateConsentClient,
  saveUserConsentOrganizations,
} from './utils.js';

const { InvalidClient, InvalidRedirectUri } = errors;

export default function consentRoutes<T extends IRouterParamContext>(
  router: Router<unknown, WithInteractionDetailsContext<T>>,
  tenant: TenantContext
) {
  const { provider, envSet, queries, libraries } = tenant;
  const consentPath = `${interactionPrefix}/consent`;

  router.post(
    consentPath,
    koaGuard({
      body: z.object({
        organizationIds: z.string().array().optional(),
        organizationConsent: z.boolean().optional(),
      }),
      status: [200, 400, 403, 422],
    }),
    koaAppAccessControl(envSet, libraries),
    async (ctx, next) => {
      const {
        interactionDetails,
        guard: {
          body: { organizationIds, organizationConsent },
        },
      } = ctx;

      const {
        session,
        params: { client_id: applicationId, redirect_uri: redirectUri, scope },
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
      if (
        EnvSet.values.isDevFeaturesEnabled &&
        organizationConsent === true &&
        !treatAsCimdClient &&
        (await isThirdPartyApplication(queries, applicationId))
      ) {
        const redirectTo = await submitIncrementalOrganizationConsent({
          ctx,
          tenant,
          applicationId,
          userId,
          organizationIds,
          missingOIDCScope,
          allMissingResourceScopes,
        });

        ctx.body = { redirectTo };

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
            .getEntities(Organizations, {
              applicationId,
              userId,
            })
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
        organizations.map(async ({ name, id }) => {
          const missingResourceScopes = await filterAndParseMissingResourceScopes({
            resourceScopes: allMissingResourceScopes,
            envSet,
            queries,
            libraries,
            userId,
            organizationId: id,
            applicationId,
          });

          return { name, id, missingResourceScopes };
        })
      );
      /* === End rebuild resource scopes === */

      // Join the missing resource scopes from the prompt details and the missing resource scopes from the organizations
      const resourceScopesEntries: Array<[string, string[]]> = missingResourceScopes.map(
        ({ resource, scopes }) => [resource.indicator, scopes.map(({ name }) => name)]
      );
      const resourceScopesToGrant: Record<string, string[]> = Object.fromEntries(
        organizationsWithMissingResourceScopes.reduce<Array<[string, string[]]>>(
          (entries, { missingResourceScopes }) => {
            const organizationEntries: Array<[string, string[]]> = missingResourceScopes.map(
              ({ resource, scopes }) => [resource.indicator, scopes.map(({ name }) => name)]
            );

            // The entries whose resource indicator is not present in the previous entries
            const newEntries: Array<[string, string[]]> = organizationEntries.filter(
              ([resourceIndicator]) =>
                !entries.some(([indicator]) => indicator === resourceIndicator)
            );

            const existingEntries: Array<[string, string[]]> = entries.map(
              ([indicator, scopes]) => {
                const organizationEntry = organizationEntries.find(
                  ([resourceIndicator]) => resourceIndicator === indicator
                );

                if (!organizationEntry) {
                  return [indicator, scopes];
                }

                return [indicator, deduplicate([...scopes, ...organizationEntry[1]])];
              }
            );

            return [...newEntries, ...existingEntries];
          },
          resourceScopesEntries
        )
      );

      const resourceScopesToReject = buildResourceScopesToReject(
        allMissingResourceScopes,
        resourceScopesToGrant,
        treatAsCimdClient
      );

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

      // DEV: Incremental organization consent
      if (EnvSet.values.isDevFeaturesEnabled && !treatAsCimdClient && isThirdParty) {
        ctx.body = await buildIncrementalConsentInfoResponse({
          provider,
          envSet,
          queries,
          libraries,
          application,
          applicationId: clientId,
          userId: accountId,
          grantId: interactionDetails.grantId,
          redirectUri,
          requestedScope: scope,
          requestedResource: resource,
          boundOrganizationIdParam: boundOrganizationId,
          missingOIDCScope,
          allMissingResourceScopes,
        });

        return next();
      }

      const userInfo = await queries.users.findUserById(accountId);

      // The missingResourceScopes from the prompt details are from `getResourceServerInfo`,
      // which contains resource scopes and organization resource scopes.
      // We need to separate the organization resource scopes from the resource scopes.
      // The "scopes" in `missingResourceScopes` do not have "id", so we have to rebuild the scopes list.
      const missingResourceScopes = await filterAndParseMissingResourceScopes({
        resourceScopes: allMissingResourceScopes,
        envSet,
        queries,
        libraries,
        userId: accountId,
        applicationId: clientId,
      });

      // Find the organizations if the application is requesting the organizations scope.
      const organizations = missingOIDCScope?.includes(UserScope.Organizations)
        ? await queries.organizations.relations.users.getOrganizationsByUserId(accountId)
        : [];

      const organizationsWithMissingResourceScopes = await Promise.all(
        organizations.map(async ({ name, id }) => {
          const missingResourceScopes = await filterAndParseMissingResourceScopes({
            resourceScopes: allMissingResourceScopes,
            envSet,
            queries,
            libraries,
            userId: accountId,
            organizationId: id,
            applicationId: clientId,
          });

          return { name, id, missingResourceScopes };
        })
      );

      ctx.body = {
        application,
        user: publicUserInfoGuard.parse(userInfo),
        organizations: organizationsWithMissingResourceScopes,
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

  registerOrganizationConsentRoutes(router, consentPath, tenant);
}
