import { ConnectorType, connectorMetadataGuard } from '@logto/connector-kit';
import { z } from 'zod';

import { Connectors } from '../db-entries/index.js';

export type { ConnectorMetadata } from '@logto/connector-kit';
export { ConnectorType, ConnectorPlatform } from '@logto/connector-kit';

export const connectorResponseGuard = Connectors.guard
  .pick({
    id: true,
    syncProfile: true,
    enableTokenStorage: true,
    config: true,
    metadata: true,
    connectorId: true,
  })
  .merge(connectorMetadataGuard)
  .merge(
    z.object({
      type: z.nativeEnum(ConnectorType),
      skipMfa: Connectors.guard.shape.skipMfa.optional(),
      isDemo: z.boolean().optional(),
      extraInfo: z.record(z.unknown()).optional(),
      usage: z.number().optional(),
      /**
       * The verification code limits of a connector that sends and checks codes itself, or `null`
       * for other connectors. `expirationDuration` is in seconds. Omitted when dev features are
       * disabled.
       */
      managedVerificationLimits: z
        .object({ expirationDuration: z.number(), maxRetryAttempts: z.number() })
        .nullable()
        .optional(),
    })
  );

export type ConnectorResponse = z.infer<typeof connectorResponseGuard>;

export const connectorFactoryResponseGuard = z
  .object({
    type: z.nativeEnum(ConnectorType), // Omit<BaseConnector<ConnectorType>, 'configGuard' | 'metadata'>
    isDemo: z.boolean().optional(),
  })
  .merge(connectorMetadataGuard);

export type ConnectorFactoryResponse = z.infer<typeof connectorFactoryResponseGuard>;
