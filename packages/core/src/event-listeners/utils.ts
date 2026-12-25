import { conditional } from '@silverhand/essentials';
import type { KoaContextWithOIDC } from 'oidc-provider';

import { type WithAppSecretContext } from '#src/middleware/koa-app-secret-transpilation.js';
import type { LogPayload } from '#src/middleware/koa-audit-log.js';
import { getClientIdentifierPayload, shouldAttributeToCimd } from '#src/oidc/cimd/index.js';
import { sensitiveDataMask } from '#src/utils/sensitive-data.js';

/**
 * Masked where the parameters are read, so that every OIDC log entry is covered whatever its key,
 * and other `code` fields such as `error.code` stay readable.
 */
const credentialParams = new Set(['client_assertion', 'code', 'code_verifier', 'device_code']);

/** The provider keeps parameters that were not sent as `undefined`, so leave those unmasked. */
const maskCredentialParams = (params: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(params).map(([key, value]) => [
      key,
      value !== undefined && credentialParams.has(key) ? sensitiveDataMask : value,
    ])
  );

export const extractInteractionContext = (
  ctx: WithAppSecretContext<KoaContextWithOIDC>
): LogPayload => {
  const {
    entities: { Account, Session, Client, Interaction },
    params,
  } = ctx.oidc;

  const submittedClientId = params?.client_id;

  /**
   * `grant.error` fires for failures thrown before the provider resolves the Client entity — a
   * CIMD document fetch or metadata-validation failure lands exactly there — so fall back to the
   * submitted `client_id`, but only when it should be attributed to CIMD: `applicationId`
   * attribution stays resolution-backed, keeping a mistyped registered id unattributed as before.
   */
  const cimdFallbackClientId = conditional(
    typeof submittedClientId === 'string' &&
      shouldAttributeToCimd(submittedClientId) &&
      submittedClientId
  );

  return {
    ...getClientIdentifierPayload(Client?.clientId ?? cimdFallbackClientId),
    applicationSecret: ctx.appSecret,
    sessionId: Session?.jti,
    interactionId: Interaction?.jti,
    userId: Account?.accountId,
    params: params && maskCredentialParams(params),
  };
};
