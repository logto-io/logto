import { type Optional } from '@silverhand/essentials';
import { type AllClientMetadata, type KoaContextWithOIDC } from 'oidc-provider';

/**
 * The client OpenAI generates per plugin connection, `https://chatgpt.com/oauth/{id}/client.json`.
 * The stable `https://chatgpt.com/oauth/client.json` signs its token requests, so it is left out.
 */
const openAiPluginClientIdRegEx = /^https:\/\/chatgpt\.com\/oauth\/[^#/?]+\/client\.json$/;

export const isOpenAiPluginClient = (clientId: string) => openAiPluginClientIdRegEx.test(clientId);

/**
 * Temporary workaround for an OpenAI bug: the document of a plugin client prefers
 * `private_key_jwt`, but the plugin submission dashboard sends token requests without a client
 * assertion, so submitting a plugin fails with `invalid_client`. Treat such a request as coming
 * from a public client, which the document also declares support for. PKCE still applies, and a
 * request with an assertion is still verified. Refresh tokens of these clients rotate on every
 * refresh, see `rotateRefreshToken` in `init.ts`.
 *
 * This deliberately deviates from CIMD, which requires the assertion.
 *
 * TODO: @xiaoyijun Remove this file, its usage in `index.ts`, and the rotation rule in `init.ts` once
 * OpenAI signs these requests. Track the fix in the OpenAI bug report:
 * {@link https://community.openai.com/t/1430461}
 */
export const getOpenAiPluginClientAuthOverride = (
  ctx: KoaContextWithOIDC | undefined,
  {
    client_id: clientId = '',
    token_endpoint_auth_methods_supported: supportedMethods,
  }: AllClientMetadata
): Optional<AllClientMetadata> => {
  const isUnsignedTokenRequest =
    ctx?.oidc.route === 'token' && ctx.oidc.params?.client_assertion === undefined;
  const supportsPublicClient = Array.isArray(supportedMethods) && supportedMethods.includes('none');

  if (!isUnsignedTokenRequest || !isOpenAiPluginClient(clientId) || !supportsPublicClient) {
    return;
  }

  // The client schema rejects a signing algorithm on a public client.
  return { token_endpoint_auth_method: 'none', token_endpoint_auth_signing_alg: undefined };
};
