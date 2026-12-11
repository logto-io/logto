import { type z } from 'zod';

import { Logs } from '../../db-entries/index.js';

import type * as action from './action.js';
import type * as hook from './hook.js';
import type * as interaction from './interaction.js';
import type * as jwtCustomizer from './jwt-customizer.js';
import type * as providerToken from './provider-token.js';
import type * as saml from './saml.js';
import type * as token from './token.js';
import type * as trustedDevice from './trusted-device.js';

export * as interaction from './interaction.js';
export * as token from './token.js';
export * as hook from './hook.js';
export * as action from './action.js';
export * as jwtCustomizer from './jwt-customizer.js';
export * as providerToken from './provider-token.js';
export * as saml from './saml.js';
export * as trustedDevice from './trusted-device.js';

/** Fallback for empty or unrecognized log keys. */
export const LogKeyUnknown = 'Unknown';

export type InteractionLogKey = interaction.LogKey;
export type TokenLogKey = token.LogKey;
export type WebhookLogKey = hook.LogKey;
export type ActionLogKey = action.LogKey;
export type JwtCustomizerLogKey = jwtCustomizer.LogKey;
export type ProviderTokenLogKey = providerToken.LogKey;
export type SamlLogKey = saml.LogKey;
export type TrustedDeviceLogKey = trustedDevice.LogKey;

/**
 * The union type of all available audit log keys.
 *
 * - All user-facing audit log keys should be included here.
 * - Webhook log keys are excluded.
 */
export type AuditLogKey =
  | typeof LogKeyUnknown
  | InteractionLogKey
  | TokenLogKey
  | SamlLogKey
  | ActionLogKey
  | JwtCustomizerLogKey
  | TrustedDeviceLogKey
  | ProviderTokenLogKey;

/**
 * The union type of all available log keys.
 * Note duplicate keys are allowed but should be avoided.
 **/
export type LogKey = AuditLogKey | WebhookLogKey;

export type AuditLogPrefix =
  | interaction.Prefix
  | token.Type
  | saml.Prefix
  | action.Prefix
  | jwtCustomizer.Prefix
  | providerToken.Prefix
  | trustedDevice.Prefix
  | typeof LogKeyUnknown;

export type WebhookLogPrefix = hook.Type;

/** `Logs.guard` without the trigger-kept `payload_*` lookup columns, for API responses. */
export const logResponseGuard = Logs.guard.omit({
  payloadUserId: true,
  payloadApplicationId: true,
  payloadHookId: true,
});

export type LogResponse = z.infer<typeof logResponseGuard>;
