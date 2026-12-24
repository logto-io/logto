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
import {
  isIncrementalConsentCandidate,
  resolveIsThirdPartyApplication,
} from '#src/oidc/resource.js';
import type TenantContext from '#src/tenants/TenantContext.js';
import assertThat from '#src/utils/assert-that.js';

import { interactionPrefix } from '../const.js';

import { getConsentApplicationDisplayData } from './application-display.js';
import { submitIncrementalOrganizationConsent } from './organization-consent-submit.js';
import {
  findLegacyRejectedResourceScopes,
  resolveOrganizationConsentInfo,
} from './organization-consent.js';
import { getRequestedUserScopes, resolveUserConsentInfo, saveUserConsent } from './user-consent.js';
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

      const isIncrementalConsentEnabled =
        isIncrementalConsentCandidate(applicationId, treatAsCimdClient) &&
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

      // The provider omits previously rejected scopes from the prompt. Grant the same user
      // scopes we save so consent() clears their old rejections even on an empty-body POST.
      const userScopes = isIncrementalConsentEnabled
        ? await getRequestedUserScopes(libraries, applicationId, { scope, resource })
        : undefined;

      if (userScopes) {
        await saveUserConsent(queries, applicationId, userId, userScopes);
      }

      const resourceScopesToGrant = buildResourceScopesToGrant(
        [...missingResourceScopes, ...(userScopes ?? [])],
        organizationsWithMissingResourceScopes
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

      const isIncrementalConsentEnabled =
        isIncrementalConsentCandidate(clientId, treatAsCimdClient) && isThirdParty;
      // Show the requested scopes a pre-launch consent rejected as missing again; remove with
      // `#src/oidc/legacy-grant-rejection.js`.
      const legacyRejectedResourceScopes = isIncrementalConsentEnabled
        ? await findLegacyRejectedResourceScopes(provider, interactionDetails)
        : {};

      const [organizationConsentInfo, userInfo, userConsentInfo] = await Promise.all([
        isIncrementalConsentEnabled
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
        resolveUserConsentInfo(tenant, {
          userId: accountId,
          applicationId: clientId,
          isIncrementalConsentEnabled,
          requestedScope: scope,
          requestedResource: resource,
          allMissingResourceScopes,
          legacyRejectedResourceScopes,
        }),
      ]);

      ctx.body = {
        application,
        user: publicUserInfoGuard.parse(userInfo),
        ...conditional(isIncrementalConsentEnabled && { organizationConsent: true as const }),
        ...organizationConsentInfo,
        ...userConsentInfo,
        // Filter out the OIDC scopes that are not needed for the consent page.
        missingOIDCScope: missingOIDCScope?.filter(
          (scope) => scope !== 'openid' && scope !== 'offline_access'
        ),
        // Device flow consent does not require a redirect_uri.
        redirectUri: typeof redirectUri === 'string' ? redirectUri : undefined,
      } satisfies ConsentInfoResponse;

      return next();
    }
  );
}
