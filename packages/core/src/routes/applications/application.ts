// TODO: @darcyYe refactor this file later to remove disable max line comment
/* eslint-disable max-lines */
import type { Role, Application } from '@logto/schemas';
import {
  adminTenantId,
  ApplicationType,
  buildBuiltInApplicationDataForTenant,
  defaultApplicationSecretName,
  hasSecrets,
  InternalRole,
  ManagementApiScope,
  ProductEvent,
  isBuiltInApplicationId,
  applicationResponseGuard,
  brandingGuard,
} from '@logto/schemas';
import { generateStandardId, generateStandardSecret } from '@logto/shared';
import { conditional } from '@silverhand/essentials';
import { boolean, object, string, z } from 'zod';

import { EnvSet } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import koaGuard from '#src/middleware/koa-guard.js';
import koaManagementApiPermission from '#src/middleware/koa-management-api-permission.js';
import koaPagination from '#src/middleware/koa-pagination.js';
import { buildOidcClientMetadata } from '#src/oidc/utils.js';
import assertThat from '#src/utils/assert-that.js';
import { parseSearchParamsForSearch } from '#src/utils/search.js';

import { captureEvent } from '../../utils/posthog.js';
import type { ManagementApiRouter, RouterInitArgs } from '../types.js';

import { assertApplicationAccessControlHasRules } from './application-access-control/utils.js';
import applicationAccessControlRoutes from './application-access-control.js';
import applicationCustomDataRoutes from './application-custom-data.js';
import applicationOrganizationRoutes from './application-organization.js';
import applicationProtectedAppMetadataRoutes from './application-protected-app-metadata.js';
import applicationProviderTokenGrantRoutes from './application-provider-token-grant.js';
import { omitInternalApplicationSecret } from './application-response.js';
import applicationRoleRoutes from './application-role.js';
import applicationSecretRoutes, { generateInternalSecret } from './application-secret.js';
import applicationSignInExperienceRoutes from './application-sign-in-experience.js';
import applicationUserConsentOrganizationRoutes from './application-user-consent-organization.js';
import applicationUserConsentScopeRoutes from './application-user-consent-scope.js';
import { applicationCreateGuard, applicationPatchGuard } from './types.js';

const includesInternalAdminRole = (roles: Readonly<Array<{ role: Role }>>) =>
  roles.some(({ role: { name } }) => name === InternalRole.Admin);

const parseIsThirdPartQueryParam = (isThirdPartyQuery: 'true' | 'false' | undefined) => {
  if (isThirdPartyQuery === undefined) {
    return;
  }

  return isThirdPartyQuery === 'true';
};

/**
 * Third-party applications are not allowed to enable token exchange — by design, not as a
 * temporary limitation: token exchange is consent-free impersonation reserved for the tenant's
 * own services, while third-party access is governed by user consent, and the token exchange
 * grant performs no per-client scope filtering on that premise. A third party that needs an
 * exchanged token should obtain it through the tenant's own machine-to-machine backend.
 */
const assertThirdPartyApplicationTokenExchangeDisabled = (
  isThirdParty: boolean,
  allowTokenExchange?: boolean
) => {
  if (isThirdParty && allowTokenExchange === true) {
    throw new RequestError({
      code: 'application.third_party_application_cannot_enable_token_exchange',
      status: 422,
    });
  }
};

const hideOidcClientMetadataForSamlApp = (application: Application) => ({
  ...application,
  ...conditional(
    application.type === ApplicationType.SAML && {
      oidcClientMetadata: buildOidcClientMetadata(),
    }
  ),
});

const buildApplicationResponse = (application: Application, auth: { isReadOnly?: boolean }) =>
  omitInternalApplicationSecret(hideOidcClientMetadataForSamlApp(application), auth);

const hideOidcClientMetadataForSamlApps = (
  applications: readonly Application[],
  auth: { isReadOnly?: boolean }
) => {
  return applications.map((application) => buildApplicationResponse(application, auth));
};

const applicationTypeGuard = z.nativeEnum(ApplicationType);

export default function applicationRoutes<T extends ManagementApiRouter>(
  ...[router, tenant]: RouterInitArgs<T>
) {
  const {
    queries,
    id: tenantId,
    libraries: { quota, protectedApps },
  } = tenant;

  router.get(
    '/applications',
    koaManagementApiPermission(ManagementApiScope.ReadApplications),
    koaPagination({ isOptional: true }),
    koaGuard({
      query: object({
        /**
         * We treat the `types` query param as an array, but it will be parsed as string-typed
         * value if only one type is specified, manually convert to ApplicationType array.
         */
        types: applicationTypeGuard
          .array()
          .or(applicationTypeGuard.transform((type) => [type]))
          .optional(),
        excludeRoleId: string().optional(),
        excludeOrganizationId: string().optional(),
        isThirdParty: z.union([z.literal('true'), z.literal('false')]).optional(),
        // DEV: Application list icons
        ...(EnvSet.values.isDevFeaturesEnabled && {
          includeBranding: z.enum(['true', 'false']).optional(),
        }),
      }),
      response: applicationResponseGuard.extend({ branding: brandingGuard.optional() }).array(),
      status: [200, 400],
    }),
    async (ctx, next) => {
      const { limit, offset, disabled: paginationDisabled } = ctx.pagination;
      const { searchParams } = ctx.URL;
      const {
        types,
        excludeRoleId,
        excludeOrganizationId,
        isThirdParty: isThirdPartyParam,
        includeBranding,
      } = ctx.guard.query;

      if (includeBranding === 'true' && paginationDisabled) {
        throw new RequestError({
          code: 'request.invalid_input',
          status: 400,
          details: 'Parameter `includeBranding=true` requires `page` or `page_size`.',
        });
      }

      if (excludeRoleId && excludeOrganizationId) {
        throw new RequestError({
          code: 'request.invalid_input',
          status: 400,
          details:
            'Parameter `excludeRoleId` and `excludeOrganizationId` cannot be used at the same time.',
        });
      }

      const isThirdParty = parseIsThirdPartQueryParam(isThirdPartyParam);

      // This will only parse the `search` query param, other params will be ignored. Please use query guard to validate them.
      const search = parseSearchParamsForSearch(searchParams);

      const excludeApplicationsRoles = excludeRoleId
        ? await queries.applicationsRoles.findApplicationsRolesByRoleId(excludeRoleId)
        : [];

      const excludeApplicationIds = excludeApplicationsRoles.map(
        ({ applicationId }) => applicationId
      );

      if (paginationDisabled) {
        const rawApplications = await queries.applications.findApplications({
          search,
          excludeApplicationIds,
          excludeOrganizationId,
          types,
          isThirdParty,
        });
        ctx.body = hideOidcClientMetadataForSamlApps(rawApplications, ctx.auth);

        return next();
      }

      const [{ count }, applications] = await Promise.all([
        queries.applications.countApplications({
          search,
          excludeApplicationIds,
          excludeOrganizationId,
          isThirdParty,
          types,
        }),
        queries.applications.findApplications(
          {
            search,
            excludeApplicationIds,
            excludeOrganizationId,
            types,
            isThirdParty,
          },
          { limit, offset }
        ),
      ]);

      // Return totalCount to pagination middleware
      ctx.pagination.totalCount = count;
      const results = hideOidcClientMetadataForSamlApps(applications, ctx.auth);

      if (includeBranding !== 'true' || results.length === 0) {
        ctx.body = results;
        return next();
      }

      const rows = await queries.applicationSignInExperiences.findBrandingByApplicationIds(
        results.map(({ id }) => id)
      );
      const brandingById = new Map(
        rows.map(({ applicationId, branding }) => [applicationId, branding])
      );
      ctx.body = results.map((application) => ({
        ...application,
        branding: brandingById.get(application.id) ?? {},
      }));

      return next();
    }
  );

  router.post(
    '/applications',
    koaGuard({
      body: applicationCreateGuard,
      response: applicationResponseGuard,
      status: [200, 400, 422, 403, 500],
    }),
    // eslint-disable-next-line complexity
    async (ctx, next) => {
      const { oidcClientMetadata, protectedAppMetadata, ...rest } = ctx.guard.body;

      if (rest.type === ApplicationType.SAML) {
        throw new RequestError('application.saml.use_saml_app_api');
      }

      // DEV: Customizable grant TTL per application
      if (
        !EnvSet.values.isDevFeaturesEnabled &&
        rest.customClientMetadata?.grantTtlInDays !== undefined
      ) {
        throw new RequestError('request.invalid_input');
      }

      await Promise.all([
        rest.type === ApplicationType.MachineToMachine &&
          quota.guardTenantUsageByKey('machineToMachineLimit'),
        rest.isThirdParty && quota.guardTenantUsageByKey('thirdPartyApplicationsLimit'),
        quota.guardTenantUsageByKey('applicationsLimit'),
      ]);

      if (rest.type !== ApplicationType.Native && rest.customClientMetadata?.isDeviceFlow) {
        throw new RequestError({
          code: 'application.device_flow_native_only',
          status: 422,
        });
      }

      assertThat(
        rest.type !== ApplicationType.Protected || protectedAppMetadata,
        'application.protected_app_metadata_is_required'
      );

      if (rest.isThirdParty) {
        assertThat(
          [ApplicationType.Traditional, ApplicationType.SPA, ApplicationType.Native].includes(
            rest.type
          ),
          'application.invalid_third_party_application_type'
        );

        assertThirdPartyApplicationTokenExchangeDisabled(
          true,
          rest.customClientMetadata?.allowTokenExchange
        );
      }

      const application = await queries.applications.insertApplication({
        id: generateStandardId(),
        secret: generateInternalSecret(),
        oidcClientMetadata: buildOidcClientMetadata(oidcClientMetadata),
        ...conditional(
          rest.type === ApplicationType.Protected &&
            protectedAppMetadata &&
            (await protectedApps.buildProtectedAppData(protectedAppMetadata))
        ),
        ...rest,
      });

      if (hasSecrets(application.type)) {
        await queries.applicationSecrets.insert({
          name: defaultApplicationSecretName,
          applicationId: application.id,
          value: generateStandardSecret(),
        });
      }

      if (application.type === ApplicationType.Protected) {
        try {
          await protectedApps.syncAppConfigsToRemote(application.id);
        } catch (error: unknown) {
          // Delete the application if failed to sync to remote
          await queries.applications.deleteApplicationById(application.id);
          throw error;
        }
      }

      ctx.body = buildApplicationResponse(application, ctx.auth);

      if (rest.type === ApplicationType.MachineToMachine) {
        void quota.reportSubscriptionUpdatesUsage('machineToMachineLimit');
      }

      if (rest.isThirdParty) {
        void quota.reportSubscriptionUpdatesUsage('thirdPartyApplicationsLimit');
      }

      captureEvent({ tenantId, request: ctx.req }, ProductEvent.AppCreated, {
        type: rest.type,
        isThirdParty: rest.isThirdParty ?? false,
      });
      return next();
    }
  );

  router.get(
    '/applications/:id',
    koaManagementApiPermission(ManagementApiScope.ReadApplications),
    koaGuard({
      params: object({ id: string().min(1) }),
      response: applicationResponseGuard.extend({ isAdmin: z.boolean() }),
      status: [200, 404],
    }),
    async (ctx, next) => {
      const {
        params: { id },
      } = ctx.guard;

      const builtInApplication = isBuiltInApplicationId(id)
        ? buildBuiltInApplicationDataForTenant(tenantId, id)
        : undefined;
      if (builtInApplication) {
        ctx.body = { ...buildApplicationResponse(builtInApplication, ctx.auth), isAdmin: false };

        return next();
      }

      const application = await queries.applications.findApplicationById(id);
      const applicationsRoles =
        await queries.applicationsRoles.findApplicationsRolesByApplicationId(id);

      ctx.body = {
        ...buildApplicationResponse(application, ctx.auth),
        isAdmin: includesInternalAdminRole(applicationsRoles),
      };

      return next();
    }
  );

  router.patch(
    '/applications/:id',
    koaGuard({
      params: object({ id: string().min(1) }),
      body: applicationPatchGuard.merge(
        object({
          isAdmin: boolean().optional(),
        })
      ),
      response: applicationResponseGuard,
      status: [200, 400, 404, 422, 500],
    }),

    // eslint-disable-next-line complexity
    async (ctx, next) => {
      const {
        params: { id },
        body,
      } = ctx.guard;

      const { isAdmin, protectedAppMetadata, ...rest } = body;

      const pendingUpdateApplication = await queries.applications.findApplicationById(id);

      if (pendingUpdateApplication.type === ApplicationType.SAML) {
        throw new RequestError('application.saml.use_saml_app_api');
      }

      // DEV: Customizable grant TTL per application
      if (
        !EnvSet.values.isDevFeaturesEnabled &&
        rest.customClientMetadata?.grantTtlInDays !== undefined
      ) {
        throw new RequestError('request.invalid_input');
      }

      if (rest.appLevelAccessControlEnabled === true) {
        assertApplicationAccessControlHasRules(
          await queries.applicationAccessControl.findApplicationAccessControl(id)
        );
      }

      assertThirdPartyApplicationTokenExchangeDisabled(
        pendingUpdateApplication.isThirdParty,
        rest.customClientMetadata?.allowTokenExchange
      );

      /**
       * Compare instead of omitting from patch guard — `customClientMetadata` is a JSONB column
       * that gets replaced wholesale, so omitting the key would lose the existing value.
       */
      if (
        rest.customClientMetadata &&
        Boolean(rest.customClientMetadata.isDeviceFlow) !==
          Boolean(pendingUpdateApplication.customClientMetadata.isDeviceFlow)
      ) {
        throw new RequestError({
          code: 'application.device_flow_not_changeable',
          status: 422,
        });
      }

      // @deprecated
      // User can enable the admin access of Machine-to-Machine apps by switching on a toggle on Admin Console.
      // Since those apps sit in the user tenant, we provide an internal role to apply the necessary scopes.
      // This role is NOT intended for user assignment.
      if (
        isAdmin !== undefined &&
        /**
         * Note: The internal admin role was not created for the admin tenant, and it's no longer needed
         * since we migrated to RBAC-based access control. Skip this logic for the admin tenant.
         */
        tenantId !== adminTenantId
      ) {
        const [applicationsRoles, internalAdminRole] = await Promise.all([
          queries.applicationsRoles.findApplicationsRolesByApplicationId(id),
          queries.roles.findRoleByRoleName(InternalRole.Admin),
        ]);
        const usedToBeAdmin = includesInternalAdminRole(applicationsRoles);

        assertThat(
          internalAdminRole,
          new RequestError({
            code: 'entity.not_exists',
            status: 500,
            name: InternalRole.Admin,
          })
        );

        if (isAdmin && !usedToBeAdmin) {
          await queries.applicationsRoles.insertApplicationsRoles([
            { id: generateStandardId(), applicationId: id, roleId: internalAdminRole.id },
          ]);
        } else if (!isAdmin && usedToBeAdmin) {
          await queries.applicationsRoles.deleteApplicationRole(id, internalAdminRole.id);
        }
      }

      const updatedProtectedApplication = await (async () => {
        if (!protectedAppMetadata) {
          return;
        }

        const { type, protectedAppMetadata: originProtectedAppMetadata } = pendingUpdateApplication;
        assertThat(type === ApplicationType.Protected, 'application.protected_application_only');
        assertThat(
          originProtectedAppMetadata,
          new RequestError({
            code: 'application.protected_application_misconfigured',
            status: 422,
          })
        );
        const updatedApplication = await queries.applications.updateApplicationById(id, {
          protectedAppMetadata: {
            ...originProtectedAppMetadata,
            ...protectedAppMetadata,
          },
        });
        try {
          await protectedApps.syncAppConfigsToRemote(id);
        } catch (error: unknown) {
          // Revert changes on sync failure
          await queries.applications.updateApplicationById(id, {
            protectedAppMetadata: originProtectedAppMetadata,
          });
          throw error;
        }
        return updatedApplication;
      })();

      const updatedApplication =
        Object.keys(rest).length > 0
          ? await queries.applications.updateApplicationById(id, rest, 'replace')
          : (updatedProtectedApplication ?? pendingUpdateApplication);

      ctx.body = buildApplicationResponse(updatedApplication, ctx.auth);

      return next();
    }
  );

  router.delete(
    '/applications/:id',
    koaGuard({
      params: object({ id: string().min(1) }),
      response: z.undefined(),
      status: [204, 400, 404, 422],
    }),
    async (ctx, next) => {
      const { id } = ctx.guard.params;
      const { type, protectedAppMetadata, isThirdParty } =
        await queries.applications.findApplicationById(id);

      if (type === ApplicationType.SAML) {
        throw new RequestError('application.saml.use_saml_app_api');
      }

      if (type === ApplicationType.Protected && protectedAppMetadata) {
        assertThat(
          !protectedAppMetadata.customDomains || protectedAppMetadata.customDomains.length === 0,
          'application.should_delete_custom_domains_first',
          422
        );
        await protectedApps.deleteRemoteAppConfigs(protectedAppMetadata.host);
      }
      // Note: will need delete cascade when application is joint with other tables
      await queries.applications.deleteApplicationById(id);
      ctx.status = 204;

      if (type === ApplicationType.MachineToMachine) {
        void quota.reportSubscriptionUpdatesUsage('machineToMachineLimit');
      }

      if (isThirdParty) {
        void quota.reportSubscriptionUpdatesUsage('thirdPartyApplicationsLimit');
      }

      captureEvent({ tenantId, request: ctx.req }, ProductEvent.AppDeleted, {
        type,
        isThirdParty,
      });

      return next();
    }
  );

  applicationCustomDataRoutes(router, tenant);

  applicationAccessControlRoutes(router, tenant);
  applicationProviderTokenGrantRoutes(router, tenant);
  applicationRoleRoutes(router, tenant);
  applicationProtectedAppMetadataRoutes(router, tenant);
  applicationOrganizationRoutes(router, tenant);
  applicationSecretRoutes(router, tenant);
  applicationUserConsentScopeRoutes(router, tenant);
  applicationSignInExperienceRoutes(router, tenant);
  applicationUserConsentOrganizationRoutes(router, tenant);
}
/* eslint-enable max-lines */
