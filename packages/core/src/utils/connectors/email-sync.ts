import {
  type ConnectorConfigFormItem,
  ConnectorConfigFormItemType,
  type ConnectorMetadata,
} from '@logto/connector-kit';
import { type JsonObject, SsoProviderType, supportsSocialEmailSync } from '@logto/schemas';

import { EnvSet } from '#src/env-set/index.js';

export const isEmailSyncSwitch = (item: ConnectorConfigFormItem): boolean =>
  item.key === 'disableEmailSync' && item.type === ConnectorConfigFormItemType.Switch;

export const canDefaultSocialEmailSync = (metadata: ConnectorMetadata): boolean =>
  supportsSocialEmailSync(metadata.id) && Boolean(metadata.formItems?.some(isEmailSyncSwitch));

export const supportsSsoEmailSync = (type: SsoProviderType): boolean =>
  type === SsoProviderType.SAML;

// Connector email sync defaults
export const defaultsEnabled = (): boolean => EnvSet.values.isDevFeaturesEnabled;

export const forCreate = (
  config: JsonObject | undefined,
  supported: boolean
): JsonObject | undefined =>
  supported && defaultsEnabled() && config?.disableEmailSync === undefined
    ? { ...config, disableEmailSync: true }
    : config;

export const forReplacement = (
  config: JsonObject | undefined,
  stored: JsonObject,
  supported: boolean
): JsonObject | undefined =>
  supported &&
  config &&
  config.disableEmailSync === undefined &&
  typeof stored.disableEmailSync === 'boolean'
    ? { ...config, disableEmailSync: stored.disableEmailSync }
    : config;
