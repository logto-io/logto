import { conditional, type Optional } from '@silverhand/essentials';
import { type AllClientMetadata, type KoaContextWithOIDC } from 'oidc-provider';

/**
 * The client OpenAI generates per plugin connection, `https://chatgpt.com/oauth/{id}/client.json`.
 * The stable `https://chatgpt.com/oauth/client.json` signs its token requests, so it is left out.
 */
const openAiPluginClientIdRegEx = /^https:\/\/chatgpt\.com\/oauth\/[^#/?]+\/client\.json$/;

/**
 * Temporary workaround for an OpenAI bug: the document of a plugin client prefers
 * `private_key_jwt`, but the plugin submission dashboard sends token requests without a client
 * assertion, so submitting a plugin fails with `invalid_client`. Treat such a request as coming
 * from a public client, which the document also declares support for. PKCE and refresh token
 * rotation still apply, and a request with an assertion is still verified.
 *
 * This deliberately deviates from CIMD, which requires the assertion. Remove it once OpenAI signs
 * these requests.
 *
 * @see {@link https://community.openai.com/t/1430461 | OpenAI bug report}
 */
export const getOpenAiPluginClientAuthOverride = (
  ctx: KoaContextWithOIDC | undefined,
  metadata: AllClientMetadata
): Optional<AllClientMetadata> => {
  const {
    client_id: clientId,
    token_endpoint_auth_method: preferredMethod,
    token_endpoint_auth_methods_supported: supportedMethods,
  } = metadata;

  return conditional(
    ctx?.oidc.route === 'token' &&
      ctx.oidc.params?.client_assertion === undefined &&
      clientId !== undefined &&
      openAiPluginClientIdRegEx.test(clientId) &&
      preferredMethod === 'private_key_jwt' &&
      Array.isArray(supportedMethods) &&
      supportedMethods.includes('none') && {
        token_endpoint_auth_method: 'none',
        // Since CIMD draft-03 the provider selects `private_key_jwt` whenever this list has it.
        token_endpoint_auth_methods_supported: ['none'],
        // The client schema rejects a signing algorithm on a public client.
        token_endpoint_auth_signing_alg: undefined,
      }
  );
};
