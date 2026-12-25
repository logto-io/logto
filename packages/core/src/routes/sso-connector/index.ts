import {
  ManagementApiScope,
  ProductEvent,
  SsoConnectors,
  SsoProviderType,
  ssoConnectorProvidersResponseGuard,
  ssoConnectorWithProviderConfigGuard,
} from '@logto/schemas';
import { generateStandardShortId } from '@logto/shared';
import { assert, conditional } from '@silverhand/essentials';
import { z } from 'zod';

import { EnvSet } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import koaGuard from '#src/middleware/koa-guard.js';
import koaManagementApiPermission from '#src/middleware/koa-management-api-permission.js';
import koaPagination from '#src/middleware/koa-pagination.js';
import { koaReportSubscriptionUpdates, koaQuotaGuard } from '#src/middleware/koa-quota-guard.js';
import { ssoConnectorCreateGuard, ssoConnectorPatchGuard } from '#src/routes/sso-connector/type.js';
import { ssoConnectorFactories } from '#src/sso/index.js';
import { isSupportedSsoConnector, isSupportedSsoProvider } from '#src/sso/utils.js';
import { tableToPathname } from '#src/utils/SchemaRouter.js';
import assertThat from '#src/utils/assert-that.js';

import { captureEvent } from '../../utils/posthog.js';
import { type ManagementApiRouter, type RouterInitArgs } from '../types.js';

import ssoConnectorIdpInitiatedAuthConfigRoutes from './idp-initiated-auth-config.js';
import samlSsoConnectorSigningKeyRoutes from './signing-key.js';
import {
  assertActiveSigningKeyForSignAuthnRequest,
  fetchConnectorProviderDetails,
  parseConnectorConfig,
  parseFactoryDetail,
  validateConnectorConfigConnectionStatus,
  validateConnectorDomains,
} from './utils.js';

export default function singleSignOnConnectorsRoutes<T extends ManagementApiRouter>(
  ...args: RouterInitArgs<T>
) {
  const [
    router,
    {
      id: tenantId,
      queries: {
        ssoConnectors,
        secrets,
        samlSsoConnectorSigningKeys: { findActiveSigningKeyBySsoConnectorId },
      },
      libraries: {
        quota,
        ssoConnectors: { getSsoConnectorById, getSsoConnectors },
      },
      envSet,
    },
  ] = args;

  const pathname = `/${tableToPathname(SsoConnectors.table)}`;

  /*
    Get all supported single sign on connector provider details
    - standardConnectors: OIDC, SAML, etc.
    - providerConnectors: Google, Okta, etc.
  */
  router.get(
    '/sso-connector-providers',
    koaManagementApiPermission(ManagementApiScope.ReadConnectors),
    koaGuard({
      response: ssoConnectorProvidersResponseGuard,
      status: [200],
    }),
    async (ctx, next) => {
      const { locale } = ctx;
      const factories = Object.values(ssoConnectorFactories);

      ctx.body = factories.map((factory) => parseFactoryDetail(factory, locale));

      return next();
    }
  );

  /* Create a new single sign on connector */
  router.post(
    pathname,
    koaQuotaGuard({ key: 'enterpriseSsoLimit', quota }),
    koaGuard({
      body: ssoConnectorCreateGuard,
      response: SsoConnectors.guard,
      status: [200, 400, 409, 422],
    }),
    koaReportSubscriptionUpdates({
      quota,
      key: 'enterpriseSsoLimit',
    }),
    async (ctx, next) => {
      const { body } = ctx.guard;
      const { providerName, connectorName, config, domains: rawDomains, bypassMfa, ...rest } = body;

      // Return 422 if the connector provider is not supported
      if (!isSupportedSsoProvider(providerName)) {
        throw new RequestError({
          code: 'connector.not_found',
          type: providerName,
          status: 422,
        });
      }

      // Normalize domains to lowercase for consistency
      const domains = rawDomains?.map((domain) => domain.toLowerCase());

      // Validate the connector domains if it's provided
      if (domains) {
        validateConnectorDomains(domains);
      }

      // Validate the connector config if it's provided
      const parsedConfig = config && parseConnectorConfig(providerName, config);

      // A new connector has no signing keys, so an enabled signAuthnRequest is always rejected.
      await assertActiveSigningKeyForSignAuthnRequest(parsedConfig);

      // Validate the connector name is unique
      if (connectorName) {
        const duplicateConnector = await ssoConnectors.findByConnectorName(connectorName);
        assertThat(!duplicateConnector, 'single_sign_on.duplicate_connector_name', 409);
      }

      const connectorId = generateStandardShortId();

      // Check the connection status of the connector config if it's provided
      if (parsedConfig) {
        await validateConnectorConfigConnectionStatus(
          {
            id: connectorId,
            providerName,
            config: parsedConfig,
          },
          envSet.endpoint
        );
      }

      if (rest.enableTokenStorage) {
        assertThat(
          EnvSet.values.secretVaultKek,
          new RequestError({
            code: 'request.feature_not_supported',
            status: 422,
          })
        );

        // Only OIDC connector supports token storage currently.
        const { providerType } = ssoConnectorFactories[providerName];
        assertThat(
          providerType === SsoProviderType.OIDC,
          new RequestError('connector.token_storage_not_supported')
        );
      }

      const connector = await ssoConnectors.insert({
        id: connectorId,
        providerName,
        connectorName,
        ...conditional(config && { config: parsedConfig }),
        ...conditional(domains && { domains }),
        // The enterprise SSO MFA bypass setting is still in development. Without dev features the
        // column keeps its database default. With them, an omitted value is stored as false.
        ...conditional(EnvSet.values.isDevFeaturesEnabled && { bypassMfa: bypassMfa ?? false }),
        ...rest,
      });

      ctx.body = connector;

      captureEvent({ tenantId, request: ctx.req }, ProductEvent.SsoConnectorCreated, {
        providerName,
      });
      return next();
    }
  );

  /* Get all single sign on connectors */
  router.get(
    pathname,
    koaManagementApiPermission(ManagementApiScope.ReadConnectors),
    koaPagination({ isOptional: true }),
    koaGuard({
      response: ssoConnectorWithProviderConfigGuard.array(),
      status: [200],
    }),
    async (ctx, next) => {
      const { limit, offset, disabled: paginationDisabled } = ctx.pagination;
      const [totalCount, connectors] = paginationDisabled
        ? await getSsoConnectors()
        : await getSsoConnectors(limit, offset);

      if (!paginationDisabled) {
        ctx.pagination.totalCount = totalCount;
      }

      // Fetch provider details for each connector
      const connectorsWithProviderDetails = await Promise.all(
        connectors.map(async (connector) =>
          fetchConnectorProviderDetails(connector, envSet.endpoint, ctx.locale)
        )
      );

      ctx.body = connectorsWithProviderDetails;

      return next();
    }
  );

  /* Get a single sign on connector by id */
  router.get(
    `${pathname}/:id`,
    koaManagementApiPermission(ManagementApiScope.ReadConnectors),
    koaGuard({
      params: z.object({ id: z.string().min(1) }),
      response: ssoConnectorWithProviderConfigGuard,
      status: [200, 404],
    }),
    async (ctx, next) => {
      const {
        guard: {
          params: { id },
        },
        locale,
      } = ctx;

      const connector = await getSsoConnectorById(id);

      // Fetch provider details for the connector
      const connectorWithProviderDetails = await fetchConnectorProviderDetails(
        connector,
        envSet.endpoint,
        locale
      );

      ctx.body = connectorWithProviderDetails;

      return next();
    }
  );

  /* Delete a single sign on connector by id */
  router.delete(
    `${pathname}/:id`,
    koaGuard({
      params: z.object({ id: z.string().min(1) }),
      status: [204, 404],
    }),
    koaReportSubscriptionUpdates({
      quota,
      key: 'enterpriseSsoLimit',
    }),
    async (ctx, next) => {
      const { id } = ctx.guard.params;
      const { providerName } = await getSsoConnectorById(id);

      await ssoConnectors.deleteById(id);

      ctx.status = 204;
      captureEvent({ tenantId, request: ctx.req }, ProductEvent.SsoConnectorDeleted, {
        providerName,
      });
      return next();
    }
  );

  /* Patch update a single sign on connector by id */
  router.patch(
    `${pathname}/:id`,
    koaGuard({
      params: z.object({ id: z.string().min(1) }),
      body: ssoConnectorPatchGuard,
      response: ssoConnectorWithProviderConfigGuard,
      status: [200, 400, 404, 409, 422],
    }),
    // eslint-disable-next-line complexity
    async (ctx, next) => {
      const {
        guard: {
          body,
          params: { id },
        },
        locale,
      } = ctx;

      const originalConnector = await getSsoConnectorById(id);
      const { providerName } = originalConnector;
      const { config, domains: rawDomains, ...rest } = body;
      const { providerType } = ssoConnectorFactories[providerName];

      // Normalize domains to lowercase for consistency
      const domains = rawDomains?.map((domain) => domain.toLowerCase());

      // Validate the connector domains if it's provided
      if (domains) {
        validateConnectorDomains(domains);
      }

      // Validate the connector name is unique
      if (rest.connectorName) {
        const duplicateConnector = await ssoConnectors.findByConnectorName(rest.connectorName);
        // Should not block the update of the current connector.
        assertThat(
          !duplicateConnector || duplicateConnector.id === id,
          'single_sign_on.duplicate_connector_name',
          409
        );
      }

      // Validate the connector config if it's provided
      const parsedConfig = config && parseConnectorConfig(providerName, config);

      // Check the connection status of the connector config if it's provided
      if (parsedConfig) {
        await validateConnectorConfigConnectionStatus(
          {
            id,
            providerName,
            config: parsedConfig,
          },
          envSet.endpoint
        );
      }

      if (rest.enableTokenStorage) {
        assertThat(
          EnvSet.values.secretVaultKek,
          new RequestError({
            code: 'request.feature_not_supported',
            status: 422,
          })
        );

        // Only OIDC connector supports token storage currently.
        assertThat(
          providerType === SsoProviderType.OIDC,
          new RequestError('connector.token_storage_not_supported')
        );
      }

      // Delete the token secret if the token storage is disabled
      if (rest.enableTokenStorage === false && providerType === SsoProviderType.OIDC) {
        await secrets.deleteTokenSetSecretsByEnterpriseSsoConnectorId(id);
      }

      // Enabling signed AuthnRequest requires an active signing key (validated before persisting).
      await assertActiveSigningKeyForSignAuthnRequest(parsedConfig, async () =>
        findActiveSigningKeyBySsoConnectorId(id)
      );

      // Check if there's any valid update
      const hasValidUpdate = parsedConfig ?? domains ?? Object.keys(rest).length > 0;

      // Patch update the connector only if there's any valid update
      const connector = hasValidUpdate
        ? await ssoConnectors.updateById(id, {
            ...conditional(parsedConfig && { config: parsedConfig }),
            ...conditional(domains && { domains }),
            ...rest,
          })
        : originalConnector;

      // Make the typescript happy
      assert(
        isSupportedSsoConnector(connector),
        new RequestError({ code: 'connector.not_found', status: 404 })
      );

      const connectorWithProviderDetails = await fetchConnectorProviderDetails(
        connector,
        envSet.endpoint,
        locale
      );

      ctx.body = connectorWithProviderDetails;

      return next();
    }
  );

  samlSsoConnectorSigningKeyRoutes(...args);

  // TODO: @simeng Remove when IdP initiated SSO is ready for production
  if (EnvSet.values.isDevFeaturesEnabled) {
    ssoConnectorIdpInitiatedAuthConfigRoutes(...args);
  }
}
