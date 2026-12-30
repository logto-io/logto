import { ReservedScope } from '@logto/core-kit';
import type { Client, KoaContextWithOIDC } from 'oidc-provider';

import type { EnvSet } from '#src/env-set/index.js';

import { shouldTreatAsCimdClient } from './index.js';

/**
 * The MCP authorization spec tells clients to omit `scope` when the MCP server lists none, and the
 * provider denies a request left without any scope, usually only after the user has signed in.
 * Default to `openid` instead (RFC 6749 §3.3), which only identifies the user.
 *
 * Use as an `extraParams` validator: those run even when the parameter is absent, and after the
 * provider has dropped the scopes it ignores, such as `offline_access` without `prompt=consent`.
 */
export const assignCimdDefaultScope =
  (envSet: EnvSet) =>
  (ctx: KoaContextWithOIDC, scope: string | undefined, { clientId }: Client): void => {
    // The provider leaves an empty string after removing API scopes that came without a resource.
    // Those requests asked for something, so they keep failing.
    if (ctx.oidc.params && scope === undefined && shouldTreatAsCimdClient(envSet, clientId)) {
      ctx.oidc.params.scope = ReservedScope.OpenId;
    }
  };
