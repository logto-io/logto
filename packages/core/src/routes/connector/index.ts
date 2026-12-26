/* eslint-disable max-lines */
import { type ConnectorFactory } from '@logto/cli/lib/connector/index.js';
import type router from '@logto/cloud/routes';
import { demoConnectorIds, QQConnector, validateConfig } from '@logto/connector-kit';
import {
  Connectors,
  type ConnectorMetadata,
  ConnectorType,
  ManagementApiScope,
  connectorResponseGuard,
  type JsonObject,
  ProductEvent,
} from '@logto/schemas';
import { generateStandardShortId } from '@logto/shared';
import { conditional } from '@silverhand/essentials';
import cleanDeep from 'clean-deep';
import { string, object } from 'zod';

import { EnvSet } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import { type QuotaLibrary } from '#src/libraries/quota.js';
import { getForgotPasswordAvailability } from '#src/libraries/sign-in-experience/index.js';
import koaGuard from '#src/middleware/koa-guard.js';
import koaManagementApiPermission from '#src/middleware/koa-management-api-permission.js';
import assertThat from '#src/utils/assert-that.js';
import { buildExtraInfo } from '#src/utils/connectors/extra-information.js';
import { loadConnectorFactories, transpileLogtoConnector } from '#src/utils/connectors/index.js';
import { checkSocialConnectorTargetAndPlatformUniqueness } from '#src/utils/connectors/platform.js';

import { captureEvent } from '../../utils/posthog.js';
import type { ManagementApiRouter, RouterInitArgs } from '../types.js';

import connectorAuthorizationUriRoutes from './authorization-uri.js';
import connectorConfigTestingRoutes from './config-testing.js';
import connectorFactoryRoutes from './factory.js';

const guardConnectorsQuota = async (
  factory: ConnectorFactory<typeof router>,
  quota: QuotaLibrary
) => {
  if (factory.type === ConnectorType.Social) {
    await quota.guardTenantUsageByKey('socialConnectorsLimit');
  }
};

const passwordlessConnector = new Set([ConnectorType.Email, ConnectorType.Sms]);

const validateSkipMfa = (type: ConnectorType, skipMfa?: boolean) => {
  assertThat(
    skipMfa === undefined || type === ConnectorType.Social,
    new RequestError({ code: 'connector.unexpected_type', status: 422 })
  );
};

const prepareConnectorConfig = (
  config: JsonObject | undefined,
  validate: (value: unknown) => void
) => {
  if (config === undefined) {
    return {};
  }

  // Cleaning can hide invalid input (e.g. auth: null) or remove a required field.
  validate(config);
  // Preserve top-level `{}` when cleaning empties the config so connectors allowing `{}` stay valid.
  const cleanedConfig = cleanDeep({ config }).config ?? {};
  validate(cleanedConfig);

  return { config: cleanedConfig };
};

const prepareQQConfig = (
  { id, formItems }: ConnectorMetadata,
  config?: JsonObject,
  previous?: JsonObject
) => {
  if (id !== QQConnector.factoryId || !config) {
    return config;
  }

  // QQ identity ID selection requires a connector version that supports it.
  const identityIdType = previous?.identityIdType;
  if (config.identityIdType !== undefined && identityIdType === undefined) {
    assertThat(
      EnvSet.values.isDevFeaturesEnabled && formItems?.some(({ key }) => key === 'identityIdType'),
      new RequestError({ code: 'request.feature_not_supported', status: 422 })
    );
  }

  if (!previous) {
    return config;
  }

  // Keep the original choice across full replacements, including updates from older clients.
  const currentType = identityIdType ?? QQConnector.legacyIdentityIdType;
  assertThat(
    config.identityIdType === undefined || config.identityIdType === currentType,
    new RequestError({
      code: 'request.invalid_input',
      details: 'The QQ user identifier type cannot be changed after creation.',
    })
  );

  return identityIdType === undefined ? config : { ...config, identityIdType };
};

const pickFactoryProperties = <T extends ConnectorFactory<typeof router>>(factory: T) => ({
  type: factory.type,
  name: factory.metadata.name.en,
});

export default function connectorRoutes<T extends ManagementApiRouter>(
  ...[router, tenant]: RouterInitArgs<T>
) {
  const {
    findConnectorById,
    countConnectorByConnectorId,
    deleteConnectorById,
    deleteConnectorByIds,
    insertConnector,
    replaceConnectorsByType,
    updateConnector,
  } = tenant.queries.connectors;
  const { getLogtoConnectorById, getLogtoConnectors, getLogtoConnectorByTargetAndPlatform } =
    tenant.connectors;
  const {
    quota,
    signInExperiences: { removeUnavailableSocialConnectorTargets },
  } = tenant.libraries;
  const { findDefaultSignInExperience } = tenant.queries.signInExperiences;

  router.post(
    '/connectors',
    koaGuard({
      body: Connectors.createGuard
        .pick({
          config: true,
          connectorId: true,
          metadata: true,
          syncProfile: true,
          enableTokenStorage: true,
          skipMfa: true,
        })
        /* 
          Currently the id can not be locked until the connector is successfully created.
          Some connectors providers require a pre-generated id to complete the configuration at the IdP side.
          Logto connector creation process currently has a hard dependency on the provider's config data.
          A optional pre-generated id from the client side is required to complete the connector creation process.
        */
        .merge(Connectors.createGuard.pick({ id: true }).partial()),
      response: connectorResponseGuard,
      status: [200, 400, 403, 422],
    }),
    async (ctx, next) => {
      const {
        body: {
          id: proposedId,
          connectorId,
          metadata,
          config,
          syncProfile,
          enableTokenStorage,
          skipMfa,
        },
      } = ctx.guard;

      const connectorFactories = await loadConnectorFactories();

      const connectorFactory = connectorFactories.find(
        ({ metadata: { id } }) => id === connectorId && !demoConnectorIds.includes(id)
      );

      if (!connectorFactory) {
        throw new RequestError({
          code: 'connector.not_found_with_connector_id',
          status: 422,
        });
      }

      validateSkipMfa(connectorFactory.type, skipMfa);
      await guardConnectorsQuota(connectorFactory, quota);

      if (connectorFactory.type === ConnectorType.Social) {
        assertThat(
          connectorFactory.metadata.isStandard !== true || Boolean(metadata?.target),
          'connector.should_specify_target'
        );

        assertThat(
          connectorFactory.metadata.isStandard === true || metadata === undefined,
          'connector.cannot_overwrite_metadata_for_non_standard_connector'
        );

        const { count } = await countConnectorByConnectorId(connectorId);
        assertThat(
          count === 0 || connectorFactory.metadata.isStandard === true,
          new RequestError({
            code: 'connector.multiple_instances_not_supported',
            status: 422,
          })
        );

        const duplicateConnector = await getLogtoConnectorByTargetAndPlatform(
          // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
          metadata?.target || connectorFactory.metadata.target,
          connectorFactory.metadata.platform
        );
        assertThat(
          !duplicateConnector,
          new RequestError(
            {
              code: 'connector.multiple_target_with_same_platform',
              status: 422,
            },
            {
              connectorId: duplicateConnector?.metadata.id,
              connectorName: duplicateConnector?.metadata.name,
            }
          )
        );
      }

      const preparedConfig = prepareConnectorConfig(
        prepareQQConfig(connectorFactory.metadata, config),
        (value) => {
          validateConfig(value, connectorFactory.configGuard);
        }
      );

      if (enableTokenStorage) {
        assertThat(
          EnvSet.values.secretVaultKek,
          new RequestError({
            code: 'request.feature_not_supported',
            status: 422,
          })
        );

        assertThat(
          connectorFactory.type === ConnectorType.Social &&
            connectorFactory.metadata.isTokenStorageSupported,
          new RequestError({
            code: 'connector.token_storage_not_supported',
            status: 422,
          })
        );
      }

      const insertConnectorId = proposedId ?? generateStandardShortId();
      const newConnector = {
        id: insertConnectorId,
        connectorId,
        ...cleanDeep({ syncProfile, metadata, enableTokenStorage, skipMfa }),
        ...preparedConfig,
      };

      /**
       * We can have only one working email/sms connector:
       * once we insert a new one, old connectors with same type should be deleted.
       */
      if (passwordlessConnector.has(connectorFactory.type)) {
        const connectorIdsOfSameType = connectorFactories
          .filter(({ type }) => type === connectorFactory.type)
          .map(({ metadata: { id } }) => id);

        await replaceConnectorsByType(newConnector, connectorIdsOfSameType);

        captureEvent(
          { tenantId: tenant.id, request: ctx.req },
          ProductEvent.PasswordlessConnectorUpdated,
          pickFactoryProperties(connectorFactory)
        );
      } else {
        await insertConnector(newConnector);

        captureEvent(
          { tenantId: tenant.id, request: ctx.req },
          ProductEvent.SocialConnectorCreated,
          pickFactoryProperties(connectorFactory)
        );
      }

      const connector = await getLogtoConnectorById(insertConnectorId);
      ctx.body = await transpileLogtoConnector(connector, buildExtraInfo(connector.metadata));

      return next();
    }
  );

  router.get(
    '/connectors',
    koaManagementApiPermission(ManagementApiScope.ReadConnectors),
    koaGuard({
      query: object({
        target: string().optional(),
      }),
      response: connectorResponseGuard.array(),
      status: [200, 400],
    }),
    async (ctx, next) => {
      const { target: filterTarget } = ctx.query;
      const connectors = await getLogtoConnectors();

      checkSocialConnectorTargetAndPlatformUniqueness(connectors);

      assertThat(
        connectors.filter((connector) => connector.type === ConnectorType.Email).length <= 1,
        'connector.more_than_one_email'
      );
      assertThat(
        connectors.filter((connector) => connector.type === ConnectorType.Sms).length <= 1,
        'connector.more_than_one_sms'
      );

      const filteredConnectors = filterTarget
        ? connectors.filter(({ metadata: { target } }) => target === filterTarget)
        : connectors;

      ctx.body = await Promise.all(
        filteredConnectors.map(async (connector) =>
          transpileLogtoConnector(connector, buildExtraInfo(connector.metadata))
        )
      );

      return next();
    }
  );

  router.get(
    '/connectors/:id',
    koaManagementApiPermission(ManagementApiScope.ReadConnectors),
    koaGuard({
      params: object({ id: string().min(1) }),
      response: connectorResponseGuard,
      status: [200, 404],
    }),
    async (ctx, next) => {
      const {
        params: { id },
      } = ctx.guard;
      const connector = await getLogtoConnectorById(id);

      // Hide demo connector
      assertThat(!demoConnectorIds.includes(connector.metadata.id), 'connector.not_found');

      ctx.body = await transpileLogtoConnector(connector, buildExtraInfo(connector.metadata));

      return next();
    }
  );

  router.patch(
    '/connectors/:id',
    koaGuard({
      params: object({ id: string().min(1) }),
      body: Connectors.createGuard
        .pick({
          config: true,
          metadata: true,
          syncProfile: true,
          enableTokenStorage: true,
          skipMfa: true,
        })
        .partial(),
      response: connectorResponseGuard,
      status: [200, 400, 404, 422],
    }),
    async (ctx, next) => {
      const {
        params: { id },
        body: { config, metadata, syncProfile, enableTokenStorage, skipMfa },
      } = ctx.guard;

      const {
        type,
        validateConfig,
        metadata: originalMetadata,
        dbEntry,
      } = await getLogtoConnectorById(id);

      // Cannot modify demo connector
      assertThat(!demoConnectorIds.includes(originalMetadata.id), 'connector.not_found');
      validateSkipMfa(type, skipMfa);

      assertThat(
        originalMetadata.isStandard !== true ||
          !metadata ||
          metadata.target === originalMetadata.target,
        'connector.can_not_modify_target'
      );

      assertThat(
        originalMetadata.isStandard === true || !metadata,
        'connector.cannot_overwrite_metadata_for_non_standard_connector'
      );

      if (syncProfile) {
        assertThat(
          type === ConnectorType.Social,
          new RequestError({ code: 'connector.invalid_type_for_syncing_profile', status: 422 })
        );
      }

      if (enableTokenStorage) {
        assertThat(
          EnvSet.values.secretVaultKek,
          new RequestError({
            code: 'request.feature_not_supported',
            status: 422,
          })
        );

        assertThat(
          type === ConnectorType.Social && originalMetadata.isTokenStorageSupported,
          new RequestError({
            code: 'connector.token_storage_not_supported',
            status: 422,
          })
        );
      }

      const preparedConfig = prepareConnectorConfig(
        prepareQQConfig(originalMetadata, config, dbEntry.config),
        validateConfig
      );

      if (
        type === ConnectorType.Social &&
        originalMetadata.isTokenStorageSupported &&
        enableTokenStorage === false
      ) {
        // Delete all stored tokens when disabling token storage.
        await tenant.queries.secrets.deleteTokenSetSecretsBySocialConnectorId(id);
      }

      await updateConnector({
        set: {
          ...preparedConfig,
          metadata: conditional(metadata && cleanDeep(metadata)),
          syncProfile,
          enableTokenStorage,
          skipMfa,
        },
        where: { id },
        jsonbMode: 'replace',
      });

      const connector = await getLogtoConnectorById(id);
      ctx.body = await transpileLogtoConnector(connector, buildExtraInfo(connector.metadata));

      return next();
    }
  );

  router.delete(
    '/connectors/:id',
    koaGuard({ params: object({ id: string().min(1) }), status: [204, 404, 422] }),
    async (ctx, next) => {
      const {
        params: { id },
      } = ctx.guard;

      const { connectorId } = await findConnectorById(id);
      const connectorFactories = await loadConnectorFactories();

      const connectorFactory = connectorFactories.find(
        ({ metadata }) => metadata.id === connectorId
      );

      if (connectorFactory && passwordlessConnector.has(connectorFactory.type)) {
        const { passwordExpiration, forgotPasswordMethods } = await findDefaultSignInExperience();

        if (passwordExpiration.enabled) {
          const logtoConnectors = await getLogtoConnectors();
          const remainingConnectors = logtoConnectors.filter(({ dbEntry }) => dbEntry.id !== id);
          const forgotPasswordAvailability = getForgotPasswordAvailability(
            remainingConnectors,
            forgotPasswordMethods
          );

          assertThat(
            forgotPasswordAvailability.email || forgotPasswordAvailability.phone,
            new RequestError({
              code: 'sign_in_experiences.password_expiration_requires_forgot_password',
              status: 422,
            })
          );
        }
      }

      await deleteConnectorById(id);

      if (connectorFactory?.type === ConnectorType.Social) {
        await removeUnavailableSocialConnectorTargets();
        captureEvent(
          { tenantId: tenant.id, request: ctx.req },
          ProductEvent.SocialConnectorDeleted,
          pickFactoryProperties(connectorFactory)
        );
      }

      ctx.status = 204;

      return next();
    }
  );

  connectorConfigTestingRoutes(router, tenant);
  connectorAuthorizationUriRoutes(router, tenant);
  connectorFactoryRoutes(router, tenant);
}
/* eslint-enable max-lines */
