import createClient, { type Client } from 'openapi-fetch';

import { ClientCredentials } from './client-credentials.js';
import { type paths } from './generated-types/management.js';
import { createPaginate, type PaginateMethod } from './pagination.js';
import { normalizeScopes } from './scopes.js';
import { normalizeTimeout, toTimeoutMilliseconds } from './timeout.js';

export { ClientCredentialsError } from './client-credentials.js';
export { ManagementApiPaginationError } from './pagination.js';
export { readonlyManagementApiScopes } from './scopes.js';

/**
 * Options for creating a Management API client.
 */
export type CreateManagementApiOptions = {
  /**
   * The client ID for the machine-to-machine application in Logto. This application must be
   * granted access to the Management API.
   * @see https://a.logto.io/m2m-mapi for more details on configuring machine-to-machine access.
   */
  clientId: string;
  /**
   * The client secret for the machine-to-machine application in Logto.
   * This should be kept secure and not exposed in client-side code.
   */
  clientSecret: string;
  /**
   * The base URL for the Logto instance. Required when the tenant ID is omitted.
   * Trailing slashes are ignored.
   */
  baseUrl?: string;
  /**
   * The resource indicator for the Management API. Required when the tenant ID is omitted.
   */
  apiIndicator?: string;
  /**
   * Management API scopes to request instead of `all`. Exact duplicate values are removed and
   * empty or whitespace-containing entries are rejected. The application must be granted at least
   * one of the requested scopes, otherwise the token request fails with `ClientCredentialsError`.
   * Requested scopes that aren't granted are logged once. Requires a Logto version with
   * fine-grained Management API scopes.
   *
   * When omitted, requests the legacy `all` scope and preserves the warn-once behavior for
   * non-`all` responses.
   *
   * Use `readonlyManagementApiScopes` for read-only access to the whole tenant.
   */
  scopes?: readonly string[];
  /**
   * Share an in-flight token request across concurrent cache misses. Set to `false` when
   * requests must own their I/O, as in Cloudflare Workers. Valid cached tokens are still reused.
   * @default true
   */
  deduplicateTokenRequests?: boolean;
  /**
   * The maximum time in seconds allowed for fetching an access token.
   * Non-positive and infinite values disable the timeout. `NaN` uses the default value.
   * @default 10
   */
  tokenRequestTimeout?: number;
  /**
   * Returns an optional signal for each token request. The factory is called once per actual token
   * fetch, so concurrent callers sharing a fetch also share its signal. The signal is composed with
   * `tokenRequestTimeout`, and the first signal to abort cancels the request.
   */
  getTokenRequestSignal?: () => AbortSignal | undefined;
  /**
   * The maximum time in seconds allowed for the Management API network request after token
   * retrieval. It is composed with per-request signals, and a timeout rejects the API call.
   * Non-positive and infinite values disable the timeout. `NaN` uses the default value.
   * @default 10
   */
  requestTimeout?: number;
};

/**
 * Object options for creating a Management API client. Provide a tenant ID to derive the defaults,
 * or provide both the base URL and API indicator directly.
 */
export type CreateManagementApiConfig =
  | (CreateManagementApiOptions & { tenantId: string })
  | (CreateManagementApiOptions & {
      tenantId?: never;
      baseUrl: string;
      apiIndicator: string;
    });

/**
 * Options for creating an API client with custom token authentication.
 */
export type CreateApiClientOptions = {
  /**
   * The base URL for the Management API.
   * Trailing slashes are ignored.
   */
  baseUrl: string;
  /**
   * A function that returns a promise resolving to the access token.
   * This function will be called for each request that requires authentication.
   */
  getToken: () => Promise<string>;
  /**
   * The maximum time in seconds allowed for the API network request after `getToken()` resolves.
   * It is composed with per-request signals, and a timeout rejects the API call.
   * Non-positive and infinite values disable the timeout. `NaN` uses the default value.
   * @default 10
   */
  requestTimeout?: number;
};

/**
 * Returns the base URL for the Management API based on the tenant ID.
 * @param tenantId The tenant ID to construct the base URL.
 * @returns The base URL for the Management API.
 */
export const getBaseUrl = (tenantId: string) => `https://${tenantId}.logto.app`;

/**
 * Returns the API indicator for the Management API based on the tenant ID.
 * This will be used as the `resource` parameter when requesting an access token.
 * @param tenantId The tenant ID to construct the API indicator.
 * @returns The API indicator for the Management API.
 */
export const getManagementApiIndicator = (tenantId: string) => `${getBaseUrl(tenantId)}/api`;

/**
 * The scope used for accessing all endpoints of the Management API.
 * This is used when requesting an access token for the Management API.
 */
export const allScope = 'all';

const bearerTokenPrefix = 'Bearer ';

const normalizeBaseUrl = (baseUrl: string) => baseUrl.replace(/\/+$/u, '');

const isWellKnownPath = (schemaPath: string) => schemaPath.includes('/.well-known/');

const createRequestTimeoutFetch =
  (requestTimeout: number) => async (request: Request, requestInit?: RequestInit) => {
    const signal = AbortSignal.any([
      request.signal,
      AbortSignal.timeout(toTimeoutMilliseconds(requestTimeout)),
    ]);
    return fetch(request, { ...requestInit, signal });
  };

type LowercaseHttpMethods = {
  get: Client<paths>['GET'];
  put: Client<paths>['PUT'];
  post: Client<paths>['POST'];
  delete: Client<paths>['DELETE'];
  options: Client<paths>['OPTIONS'];
  head: Client<paths>['HEAD'];
  patch: Client<paths>['PATCH'];
  trace: Client<paths>['TRACE'];
};

type PaginationMethod = {
  paginate: PaginateMethod<paths>;
};

/** A typed Management API client with lowercase HTTP methods and pagination support. */
export type ManagementApiClient = Client<paths> & LowercaseHttpMethods & PaginationMethod;

const addClientMethods = (client: Client<paths>): ManagementApiClient =>
  // eslint-disable-next-line @silverhand/fp/no-mutating-assign -- Keep the original client identity while adding convenience methods.
  Object.assign(client, {
    get: client.GET,
    put: client.PUT,
    post: client.POST,
    delete: client.DELETE,
    options: client.OPTIONS,
    head: client.HEAD,
    patch: client.PATCH,
    trace: client.TRACE,
    paginate: createPaginate(client.GET),
  });

/**
 * Creates an API client with custom token authentication.
 *
 * This function is useful when you need full control over the authentication flow,
 * such as custom token sources.
 *
 * The client automatically skips authentication for `.well-known` endpoints.
 *
 * @param options The options including base URL and token getter function.
 * @returns A configured API client with type-safe methods.
 * @example
 * ```ts
 * import { createApiClient } from '@logto/api/management';
 *
 * const client = createApiClient({
 *   baseUrl: 'https://my-tenant.logto.app',
 *   getToken: async () => getYourToken(),
 * });
 *
 * const response = await client.get('/api/applications/{id}', {
 *   params: { path: { id: 'app-id' } },
 * });
 * ```
 */
export function createApiClient(options: CreateApiClientOptions): ManagementApiClient {
  const { baseUrl, getToken } = options;
  const requestTimeout = normalizeTimeout(options.requestTimeout);
  const client = createClient<paths>({
    baseUrl: normalizeBaseUrl(baseUrl),
    ...(requestTimeout > 0 && { fetch: createRequestTimeoutFetch(requestTimeout) }),
  });

  client.use({
    async onRequest({ schemaPath, request }) {
      if (isWellKnownPath(schemaPath)) {
        return;
      }
      const token = await getToken();
      request.headers.set('Authorization', `${bearerTokenPrefix}${token}`);
      return request;
    },
  });

  return addClientMethods(client);
}

type ManagementApiReturnType = {
  /**
   * The API client for the Management API.
   *
   * This client is configured to use the provided client credentials
   * and will automatically include the access token in requests.
   */
  apiClient: ManagementApiClient;
  /**
   * The client credentials instance used for authentication.
   */
  clientCredentials: ClientCredentials;
};

const resolveManagementApiArguments = (
  tenantIdOrConfig: string | CreateManagementApiConfig | undefined,
  options?: CreateManagementApiOptions
) => {
  if (typeof tenantIdOrConfig === 'string') {
    if (!options) {
      throw new TypeError(
        'Options are required when creating a Management API client by tenant ID'
      );
    }

    return { tenantId: tenantIdOrConfig, options };
  }

  if (!tenantIdOrConfig) {
    throw new TypeError('Provide a tenant ID or both baseUrl and apiIndicator');
  }

  return { tenantId: tenantIdOrConfig.tenantId, options: tenantIdOrConfig };
};

const resolveManagementApiEndpoints = (
  tenantId: string | undefined,
  options: CreateManagementApiOptions
) => {
  if (tenantId !== undefined && tenantId.trim().length === 0) {
    throw new TypeError('Tenant ID must not be empty');
  }

  const configuredBaseUrl =
    options.baseUrl ?? (tenantId === undefined ? undefined : getBaseUrl(tenantId));
  const apiIndicator =
    options.apiIndicator ??
    (tenantId === undefined ? undefined : getManagementApiIndicator(tenantId));

  if (configuredBaseUrl === undefined || apiIndicator === undefined) {
    throw new TypeError('Provide a tenant ID or both baseUrl and apiIndicator');
  }

  return {
    baseUrl: normalizeBaseUrl(configuredBaseUrl),
    apiIndicator,
  };
};

/**
 * Creates a Management API client from a tenant ID or an explicit base URL and API indicator.
 *
 * Before using this function, ensure that you have created a machine-to-machine application in
 * Logto and granted it access to the Management API. See the documentation for more details:
 *
 * https://a.logto.io/m2m-mapi
 *
 * This function sets up the API client with the necessary authentication using client credentials.
 * It will automatically handle token retrieval and renewal as needed.
 *
 * @param tenantIdOrConfig A tenant ID, or object options containing a tenant ID or an explicit base
 * URL and API indicator.
 * @param options The client options when the first argument is a tenant ID.
 * @returns An object containing the API client and client credentials instance.
 * @example
 * ```ts
 * import { createManagementApi } from '@logto/api/management';
 *
 * // Logto Cloud example
 * const { apiClient, clientCredentials } = createManagementApi({
 *   tenantId: 'my-tenant-id',
 *   clientId: 'my-client-id',
 *   clientSecret: 'my-client-secret',
 * });
 *
 * // Use apiClient to make requests to the Management API
 * const response = await apiClient.get('/api/users');
 * console.log(response.data);
 * ```
 *
 * @example
 * ```ts
 * // OSS example
 * const { apiClient, clientCredentials } = createManagementApi({
 *   tenantId: 'default',
 *   clientId: 'my-client-id',
 *   clientSecret: 'my-client-secret',
 *   baseUrl: 'https://my-oss-logto-instance.com',
 * });
 * ```
 */
export function createManagementApi(config: CreateManagementApiConfig): ManagementApiReturnType;
export function createManagementApi(
  tenantId: string,
  options: CreateManagementApiOptions
): ManagementApiReturnType;
export function createManagementApi(
  tenantIdOrConfig: string | CreateManagementApiConfig | undefined,
  options?: CreateManagementApiOptions
): ManagementApiReturnType {
  const { tenantId, options: resolvedOptions } = resolveManagementApiArguments(
    tenantIdOrConfig,
    options
  );
  const { baseUrl, apiIndicator } = resolveManagementApiEndpoints(tenantId, resolvedOptions);
  const {
    clientId,
    clientSecret,
    scopes,
    deduplicateTokenRequests,
    tokenRequestTimeout,
    getTokenRequestSignal,
    requestTimeout,
  } = resolvedOptions;
  const explicitScopes = scopes === undefined ? undefined : normalizeScopes(scopes);
  const clientCredentials = new ClientCredentials({
    clientId,
    clientSecret,
    tokenEndpoint: `${baseUrl}/oidc/token`,
    tokenParams: {
      resource: apiIndicator,
      scope: explicitScopes ? explicitScopes.join(' ') : allScope,
    },
    ...(explicitScopes && { expectedScopes: explicitScopes }),
    deduplicateTokenRequests,
    tokenRequestTimeout,
    getTokenRequestSignal,
  });
  const warnedScopes = new Set<string | undefined>();

  const apiClient = createApiClient({
    baseUrl,
    requestTimeout,
    getToken: async () => {
      const { value, scope } = await clientCredentials.getAccessToken();

      if (!explicitScopes && scope !== allScope && !warnedScopes.has(scope)) {
        warnedScopes.add(scope);
        console.warn(
          `The scope "${scope}" is not equal to the expected value "${allScope}". This may cause issues with API access. See https://a.logto.io/m2m-mapi to learn more about configuring machine-to-machine access to the Management API.`
        );
      }

      return value;
    },
  });

  apiClient.use({
    onResponse({ schemaPath, request, response }) {
      if (isWellKnownPath(schemaPath)) {
        return;
      }

      const authorization = request.headers.get('Authorization');

      if (!authorization?.startsWith(bearerTokenPrefix)) {
        return;
      }

      const accessToken = authorization.slice(bearerTokenPrefix.length);

      if (response.status === 401) {
        // Do not retry here because the request body may have been consumed.
        clientCredentials.invalidateAccessToken(accessToken);
      } else {
        clientCredentials.markAccessTokenAsValid(accessToken);
      }
    },
  });

  return {
    apiClient,
    clientCredentials,
  };
}
