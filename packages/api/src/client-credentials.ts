import { parseScopeString } from './scopes.js';
import { createTimeoutSignal, getAbortReason, normalizeTimeout } from './timeout.js';

/** Indicates the number of seconds. */
type Seconds = number;

export type AccessToken = {
  value: string;
  expiresAt: Seconds;
  scope?: string;
};

export class ClientCredentialsError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'ClientCredentialsError';
  }
}

export type ClientCredentialsOptions = {
  clientId: string;
  clientSecret: string;
  tokenEndpoint: string;
  tokenParams?: Record<string, string>;
  /**
   * When specified, validates that the OIDC token response `scope` is an order-insensitive
   * non-empty subset of these requested scopes before caching the token.
   *
   * Throws `ClientCredentialsError` without caching if the returned scope set is empty or contains
   * unexpected scopes, and logs a warning once per distinct missing-scope set when some requested
   * scopes were not granted.
   */
  expectedScopes?: readonly string[];
  /**
   * The time in seconds before the access token expires to consider it valid.
   * A value greater than or equal to the token lifetime causes every call to fetch a new token,
   * so cached-token invalidation protection cannot persist across calls.
   * @default 60
   */
  accessTokenExpiryLeeway?: Seconds;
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
  tokenRequestTimeout?: Seconds;
  /**
   * Returns an optional signal for each token request. The factory is called once per actual token
   * fetch, so concurrent callers sharing a fetch also share its signal. The signal is composed with
   * `tokenRequestTimeout`, and the first signal to abort cancels the request.
   */
  getTokenRequestSignal?: () => AbortSignal | undefined;
};

const createAbortPromise = (signal: AbortSignal) => {
  // eslint-disable-next-line no-use-extend-native/no-use-extend-native -- `Promise.withResolvers` is standard since ES2024; the rule's built-in method list predates it.
  const { promise, reject } = Promise.withResolvers<never>();
  const handleAbort = () => {
    reject(getAbortReason(signal, 'Token request aborted'));
  };

  if (signal.aborted) {
    handleAbort();
  } else {
    signal.addEventListener('abort', handleAbort, { once: true });
  }

  return {
    promise,
    clear: () => {
      signal.removeEventListener('abort', handleAbort);
    },
  };
};

/**
 * A class handles client credentials for API authentication. It caches the access token
 * and provides methods to retrieve it, ensuring the token is valid and refreshing it when necessary.
 */
export class ClientCredentials {
  protected accessToken?: AccessToken;

  private accessTokenPromise?: Promise<AccessToken>;

  private tokenCacheVersion = Symbol('tokenCacheVersion');

  private awaitingValidationAfterRefresh = false;

  private readonly expectedScopes?: readonly string[];

  private readonly expectedScopeSet?: ReadonlySet<string>;

  private readonly warnedMissingScopes = new Set<string>();

  get accessTokenExpiryLeeway(): Seconds {
    return this.options.accessTokenExpiryLeeway ?? 60;
  }

  get tokenRequestTimeout(): Seconds {
    return normalizeTimeout(this.options.tokenRequestTimeout);
  }

  constructor(protected options: ClientCredentialsOptions) {
    if (options.expectedScopes !== undefined) {
      this.expectedScopes = [...options.expectedScopes];
      this.expectedScopeSet = new Set(options.expectedScopes);
    }
  }

  /**
   * Retrieves the access token, refreshing it if necessary.
   * Concurrent calls share the same token request by default.
   * @returns The access token and its metadata.
   */
  async getAccessToken(): Promise<AccessToken> {
    const now = new Date();

    // Return the cached token if it is still valid.
    if (
      this.accessToken?.expiresAt &&
      this.accessToken.expiresAt > Math.floor(now.getTime() / 1000) + this.accessTokenExpiryLeeway
    ) {
      return this.accessToken;
    }

    if (this.accessToken) {
      // A natural expiry starts a new invalidation cycle.
      this.awaitingValidationAfterRefresh = false;
    }

    if (this.options.deduplicateTokenRequests === false) {
      const version = this.tokenCacheVersion;
      const token = await this.fetchAccessToken();

      // Only the first successful fetch may fill the cache, and only if it wasn't invalidated.
      if (version === this.tokenCacheVersion) {
        this.accessToken = token;
        this.tokenCacheVersion = Symbol('tokenCacheVersion');
      }

      return token;
    }

    if (this.accessTokenPromise) {
      return this.accessTokenPromise;
    }

    try {
      this.accessTokenPromise = this.fetchAccessToken();
      this.accessToken = await this.accessTokenPromise;
      return this.accessToken;
    } finally {
      this.accessTokenPromise = undefined;
    }
  }

  /**
   * Invalidates the cached token if it matches the token rejected by the API.
   * A delayed response for an older token must not invalidate a newer cached token.
   */
  invalidateAccessToken(token: string): void {
    if (this.accessToken?.value === token && !this.awaitingValidationAfterRefresh) {
      this.accessToken = undefined;
      this.tokenCacheVersion = Symbol('tokenCacheVersion');
      this.awaitingValidationAfterRefresh = true;
    }
  }

  /** Allows a future 401 to invalidate the token after the API accepts it. */
  markAccessTokenAsValid(token: string): void {
    if (this.accessToken?.value === token) {
      this.awaitingValidationAfterRefresh = false;
    }
  }

  private async fetchAccessToken(): Promise<AccessToken> {
    const timeout = createTimeoutSignal(this.tokenRequestTimeout, 'Token request timed out');

    try {
      const customSignal = this.options.getTokenRequestSignal?.();
      const signal = customSignal
        ? AbortSignal.any([timeout.signal, customSignal])
        : timeout.signal;
      const abort = createAbortPromise(signal);

      try {
        // Guard against Response implementations that do not propagate request aborts to json().
        const token = await Promise.race([this.requestAccessToken(signal), abort.promise]);
        this.validateAccessTokenScope(token);
        return token;
      } finally {
        abort.clear();
      }
    } catch (error: unknown) {
      if (error instanceof ClientCredentialsError) {
        throw error;
      }

      throw new ClientCredentialsError(
        `Failed to fetch access token: ${error instanceof Error ? error.message : String(error)}`,
        { cause: error }
      );
    } finally {
      timeout.clear();
    }
  }

  private async requestAccessToken(signal: AbortSignal): Promise<AccessToken> {
    const now = new Date();
    const response = await fetch(this.options.tokenEndpoint, {
      method: 'POST',
      redirect: 'error',
      signal,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: this.options.clientId,
        client_secret: this.options.clientSecret,
        ...this.options.tokenParams,
      }).toString(),
    });

    if (!response.ok) {
      throw new ClientCredentialsError(
        `Failed to fetch access token: ${response.status} ${response.statusText}`
      );
    }

    const data: unknown = await response.json();

    if (typeof data !== 'object' || data === null || !('access_token' in data)) {
      throw new ClientCredentialsError('Invalid response from token endpoint');
    }

    if (!('expires_in' in data) || typeof data.expires_in !== 'number') {
      throw new ClientCredentialsError('Invalid or missing expires_in in token response');
    }

    return {
      value: String(data.access_token),
      expiresAt: Math.floor(now.getTime() / 1000) + data.expires_in,
      scope: 'scope' in data && typeof data.scope === 'string' ? data.scope : undefined,
    };
  }

  private validateAccessTokenScope(token: AccessToken): void {
    if (!this.expectedScopes || !this.expectedScopeSet) {
      return;
    }

    const grantedScopeSet = parseScopeString(token.scope);

    if (grantedScopeSet.size === 0) {
      throw new ClientCredentialsError(
        `None of the requested scopes were granted to this application: ${this.expectedScopes.join(' ')}. Check its machine-to-machine roles, see https://a.logto.io/m2m-mapi.`
      );
    }

    const unexpectedScopes = [...grantedScopeSet].filter(
      (scope) => !this.expectedScopeSet?.has(scope)
    );

    if (unexpectedScopes.length > 0) {
      throw new ClientCredentialsError(
        `Token response included unexpected scopes: ${unexpectedScopes.join(' ')}. Expected a non-empty subset of: ${this.expectedScopes.join(' ')}.`
      );
    }

    const missingScopes = this.expectedScopes.filter((scope) => !grantedScopeSet.has(scope));

    if (missingScopes.length > 0) {
      const warningKey = missingScopes.join(' ');

      if (!this.warnedMissingScopes.has(warningKey)) {
        this.warnedMissingScopes.add(warningKey);
        console.warn(
          `The access token was granted a subset of requested scopes. Missing scopes: "${missingScopes.join(' ')}". Granted scopes: "${[...grantedScopeSet].join(' ')}". Requests requiring missing scopes may fail with 403.`
        );
      }
    }
  }
}
