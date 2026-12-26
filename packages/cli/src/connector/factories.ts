import chalk from 'chalk';

import { consoleLog } from '../utils.js';

import { notImplemented } from './consts.js';
import { loadConnector } from './loader.js';
import type { ConnectorPackage } from './types.js';
import { parseMetadata, validateConnectorModule } from './utils.js';

const buildConnectorFactories = async (
  connectorPackages: ConnectorPackage[],
  ignoreVersionMismatch: boolean,
  isDevFeaturesEnabled: boolean
) => {
  const connectorFactories = await Promise.all(
    connectorPackages.map(async ({ path: packagePath, name }) => {
      try {
        const factory = await loadConnector(packagePath, ignoreVersionMismatch);
        // Use the same feature setting when inspecting metadata and instantiating a connector.
        const createConnector: typeof factory = async (options) =>
          factory({ ...options, isDevFeaturesEnabled });
        const rawConnector = await createConnector({ getConfig: notImplemented });

        validateConnectorModule(rawConnector);

        return {
          metadata: await parseMetadata(rawConnector.metadata, packagePath),
          type: rawConnector.type,
          configGuard: rawConnector.configGuard,
          createConnector,
          path: packagePath,
        };
      } catch (error: unknown) {
        if (error instanceof Error) {
          consoleLog.error(
            `[load-connector] skip ${chalk.bold(name)} due to error: ${error.message}`
          );

          return;
        }

        throw error;
      }
    })
  );

  return connectorFactories.filter((factory) => factory !== undefined);
};

const cachedConnectorFactories = new Map<
  boolean,
  Awaited<ReturnType<typeof buildConnectorFactories>>
>();

export const loadConnectorFactories = async (
  connectorPackages: ConnectorPackage[],
  ignoreVersionMismatch: boolean,
  isDevFeaturesEnabled = false
) => {
  const cached = cachedConnectorFactories.get(isDevFeaturesEnabled);
  if (cached) {
    return cached;
  }

  const factories = await buildConnectorFactories(
    connectorPackages,
    ignoreVersionMismatch,
    isDevFeaturesEnabled
  );
  cachedConnectorFactories.set(isDevFeaturesEnabled, factories);

  return factories;
};
