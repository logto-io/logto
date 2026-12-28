import { BlockList, isIP } from 'node:net';

import {
  assertEnv,
  getEnv,
  getEnvAsStringArray,
  tryThat,
  yes,
  type Optional,
} from '@silverhand/essentials';
import { getCountries, getCountryCallingCode } from 'libphonenumber-js/mobile';

import UrlSet from './UrlSet.js';
import { throwErrorWithDsnMessage } from './throw-errors.js';

/**
 * Parses a timeout value from an environment variable string.
 *
 * The input may be:
 * - a numeric string (milliseconds), or
 * - the literal `DISABLE_TIMEOUT` to omit the startup parameter.
 *
 * Empty/whitespace or invalid values return `undefined`, which lets Slonik apply
 * its default timeout of 60000 ms.
 *
 * @param value - Raw string value from an environment variable.
 * @returns A finite numeric timeout, `DISABLE_TIMEOUT`, or `undefined`.
 *
 * @example
 * const timeout = parseTimeoutEnv(process.env.DATABASE_STATEMENT_TIMEOUT);
 * if (timeout === 'DISABLE_TIMEOUT') {
 *   // omit the startup parameter entirely so server defaults apply
 * }
 */
export const parseTimeoutEnv = (value?: string): Optional<number | 'DISABLE_TIMEOUT'> => {
  if (value === undefined) {
    return;
  }

  const normalized = value.trim();

  if (normalized === '') {
    return;
  }

  if (normalized === 'DISABLE_TIMEOUT') {
    return 'DISABLE_TIMEOUT';
  }

  const parsed = Number(normalized);

  // Can not use `conditional()` since 0 will be treated as falsy and hence return undefined incorrectly.
  return Number.isFinite(parsed) ? parsed : undefined;
};

export const parseNonNegativeIntegerEnv = (value?: string, fallback = 0): number => {
  const normalized = value?.trim();

  if (!normalized) {
    return fallback;
  }

  const parsed = Number(normalized);

  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : fallback;
};

const addSsrfAllowedAddress = (list: BlockList, entry: string) => {
  const segments = entry.split('/');

  if (segments.length !== 1 && segments.length !== 2) {
    throw new Error(`Invalid address in \`SSRF_ALLOWED_ADDRESSES\`: ${entry}`);
  }

  const [address, prefix] = segments;
  const ipVersion = address && isIP(address);

  if (!address || !ipVersion) {
    throw new Error(`Invalid address in \`SSRF_ALLOWED_ADDRESSES\`: ${entry}`);
  }

  const family = ipVersion === 6 ? 'ipv6' : 'ipv4';

  if (prefix === undefined) {
    list.addAddress(address, family);
    return;
  }

  const maxPrefix = family === 'ipv6' ? 128 : 32;
  const parsedPrefix = Number(prefix);

  if (!/^\d+$/.test(prefix) || parsedPrefix > maxPrefix) {
    throw new Error(`Invalid CIDR prefix in \`SSRF_ALLOWED_ADDRESSES\`: ${entry}`);
  }

  list.addSubnet(address, parsedPrefix, family);
};

const parseSsrfAllowedAddresses = (entries: string[]): Optional<BlockList> => {
  if (entries.length === 0) {
    return undefined;
  }

  const list = new BlockList();

  for (const entry of entries) {
    addSsrfAllowedAddress(list, entry);
  }

  return list;
};

const knownCountryCallingCodes = new Set<string>(
  getCountries().map((country) => getCountryCallingCode(country))
);

/**
 * Parse a comma-separated allowlist of phone country calling codes.
 *
 * Entries are normalized to digits without a leading `+`, validated against the mobile calling
 * code metadata used by the Experience country picker, and deduplicated while preserving order.
 * Empty entries are ignored; malformed or unknown entries fail fast at startup.
 */
const parsePhoneCountryCodeAllowlist = (entries: string[]): string[] => {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const entry of entries) {
    const trimmed = entry.trim();

    if (!trimmed) {
      continue;
    }

    const normalized = trimmed.replace(/^\+/, '');

    if (!/^\+?[1-9]\d{0,2}$/.test(trimmed) || !knownCountryCallingCodes.has(normalized)) {
      throw new Error(
        `Invalid phone country calling code in \`PHONE_COUNTRY_CODE_ALLOWLIST\`: ${trimmed}`
      );
    }

    if (!seen.has(normalized)) {
      seen.add(normalized);
      // eslint-disable-next-line @silverhand/fp/no-mutating-methods -- Building the parsed list.
      result.push(normalized);
    }
  }

  return result;
};

export default class GlobalValues {
  public readonly isProduction = getEnv('NODE_ENV') === 'production';
  public readonly isIntegrationTest = yes(getEnv('INTEGRATION_TEST'));
  public readonly isUnitTest = getEnv('NODE_ENV') === 'test';
  public readonly isDevFeaturesEnabled = !this.isProduction || yes(getEnv('DEV_FEATURES_ENABLED'));

  public readonly httpsCert = process.env.HTTPS_CERT_PATH;
  public readonly httpsKey = process.env.HTTPS_KEY_PATH;
  public readonly isHttpsEnabled = Boolean(this.httpsCert && this.httpsKey);

  /**
   * The UrlSet with no prefix for Logto core service. It serves requests to the OIDC Provider and Management APIs
   * from all tenants.
   *
   * Especially, a glob (`*`) is allowed for the hostname of its property `endpoint` to indicate if the domain-based multi-tenancy (DBMT)
   * is enabled which affects some critical behaviors of Logto.
   *
   * **When DBMT is enabled**
   *
   * - For non-admin tenants, tenant endpoint will be generated by replacing the glob in the `urlSet.endpoint`.
   * - For admin tenant, if `adminUrlSet` has no endpoint available, tenant endpoint will be generated by replacing the glob in the `urlSet.endpoint`.
   * - Admin Console will NOT be served under admin tenant since the cloud service will do.
   * - Incoming requests will use glob matching to parse the tenant ID from the request URL.
   *
   * ```ts
   * // ENDPOINT='https://*.domain.com'
   * getTenantEndpoint('foo') => 'https://foo.domain.com'
   * ```
   *
   * **When DBMT is disabled**
   *
   * - For non-admin tenants, tenant endpoint will always be `urlSet.endpoint`.
   * - For admin tenant, tenant endpoint will always be `adminUrlSet.endpoint`.
   * - Admin Console will be served under admin tenant.
   * - Incoming requests will check whether the URL matches adminUrlSet.endpoint, which indicates the admin tenant ID. If there is no match, the default tenant ID will be used.
   */
  public readonly urlSet = new UrlSet(this.isHttpsEnabled, 3001);
  /**
   * The UrlSet with prefix `ADMIN_` for Logto admin tenant. To completely disable it, set `ADMIN_DISABLE_LOCALHOST` to a truthy value and leave `ADMIN_ENDPOINT` unset.
   *
   * Should be disabled on the cloud.
   *
   * @see urlSet For mutual effects between these two sets.
   */
  public readonly adminUrlSet = new UrlSet(this.isHttpsEnabled, 3002, 'ADMIN_');
  /**
   * The UrlSet with prefix `CLOUD_` for Logto cloud service. It affects Admin Console Redirect URIs and some CORS configuration.
   */
  public readonly cloudUrlSet = new UrlSet(this.isHttpsEnabled, 3003, 'CLOUD_');

  /** @see urlSet For detailed explanation. */
  public readonly isDomainBasedMultiTenancy = this.urlSet.endpoint.hostname.includes('*');

  /**
   * **NOTE: This is an internal dev-only feature.**
   *
   * This value indicates path-based multi-tenancy (PBMT) is enabled by setting env variable `PATH_BASED_MULTI_TENANCY` to a truthy value.
   *
   * Note the value will always be `false` if domain-based multi-tenancy is enabled.
   *
   * **When PBMT is enabled**
   *
   * - For non-admin tenants, tenant endpoint will be generated by appending the tenant ID to `urlSet.endpoint`.
   * - For admin tenant, if `adminUrlSet` has no endpoint available, tenant endpoint will be generated by appending the tenant ID to `urlSet.endpoint`.
   * - Admin Console will NOT be served under admin tenant since the cloud service will do.
   * - Incoming requests will try to match the position of pathname segments of the URLs in `urlSet.deduplicated()` to parse the tenant ID from the request URL.
   *
   * ```ts
   * // ENDPOINT='https://domain.com/foo'
   * getTenantEndpoint('bar') => 'https://domain.com/foo/bar'
   * matchTenantId('https://domain.com/foo/bar') => 'bar'
   * matchTenantId('http://localhost:3001/foo/bar') => 'foo'
   * ```
   *
   * @see urlSet
   */
  public readonly isPathBasedMultiTenancy =
    !this.isDomainBasedMultiTenancy && yes(getEnv('PATH_BASED_MULTI_TENANCY'));

  /** Alias for `isDomainBasedMultiTenancy || isPathBasedMultiTenancy`. */
  public get isMultiTenancy(): boolean {
    return this.isDomainBasedMultiTenancy || this.isPathBasedMultiTenancy;
  }

  /** If the env explicitly indicates it's in the cloud environment. */
  public readonly isCloud = yes(getEnv('IS_CLOUD'));

  /**
   * Optional JSON object for Turnstile smoke tests. `repositoryId` is a numeric string and
   * `workflow` is the trusted workflow filename. `allowedCallers` optionally lists workflow
   * filenames that can call it from the same repository and branch.
   *
   * @example `{"repositoryId":"12345","workflow":"smoke.yml","allowedCallers":["ci.yml"]}`
   */
  public readonly smokeTestGithubTrust = getEnv('SMOKE_TEST_GITHUB_TRUST');

  /**
   * Whether a self-hosted deployment stops sending its usage counts with the license refresh. The
   * refresh itself still runs, and usage is still evaluated locally.
   *
   * Reporting is on unless this is set, and there is no other way to change it. Set it on every
   * instance of the deployment, since whichever instance claims a refresh sends it.
   */
  public readonly isLicenseUsageReportingDisabled = yes(
    getEnv('SELF_HOSTED_LICENSE_USAGE_REPORTING_DISABLED')
  );

  /**
   * Whether outbound requests to operator-supplied URLs are protected against SSRF. This covers
   * oidc-provider's own requests (backchannel logout, client `jwks_uri`, ...) as well as webhook
   * delivery and enterprise SSO connector discovery.
   *
   * Protection is enabled by default and can only be disabled in self-hosted deployments, where
   * reaching a trusted endpoint on a private network is a legitimate setup. Features that resolve
   * unregistered remote clients, such as CIMD, must only be enabled while this is true.
   *
   * `OIDC_PROVIDER_SSRF_PROTECTION_DISABLED` is the original, narrower name of the opt-out and is
   * still honored so deployments that already set it keep working.
   */
  public readonly isSsrfProtectionEnabled =
    this.isCloud ||
    !(
      yes(getEnv('SSRF_PROTECTION_DISABLED')) ||
      yes(getEnv('OIDC_PROVIDER_SSRF_PROTECTION_DISABLED'))
    );

  /**
   * @deprecated Renamed to `isSsrfProtectionEnabled` as the protection now covers webhook delivery
   * and SSO connector discovery/metadata requests as well.
   */
  public get isOidcProviderSsrfProtectionEnabled(): boolean {
    return this.isSsrfProtectionEnabled;
  }

  /**
   * Destinations that stay reachable while the SSRF protection is on, as a comma-separated list of
   * IP addresses or CIDR ranges (`127.0.0.1,10.0.0.0/8,::1`).
   *
   * Prefer this over `SSRF_PROTECTION_DISABLED` when only a known internal host has to be reached:
   * naming the destinations keeps every other special-use address blocked. Features that accept
   * unauthenticated target URLs, such as CIMD, are disabled while an allowlist is configured.
   * Ignored in Cloud.
   */
  public readonly ssrfAllowedAddresses = this.isCloud
    ? []
    : getEnvAsStringArray('SSRF_ALLOWED_ADDRESSES');

  /** Parsed at startup so malformed entries cannot throw from a socket event listener. */
  public readonly ssrfAllowedAddressBlockList = parseSsrfAllowedAddresses(
    this.ssrfAllowedAddresses
  );

  /**
   * Country calling codes (digits without a leading `+`) whose phone numbers may receive
   * verification codes. Comma-separated via `PHONE_COUNTRY_CODE_ALLOWLIST`; unset or empty means
   * unrestricted. Malformed or unknown entries fail startup when the feature is enabled. This is a
   * process-wide setting and requires a restart to change.
   */
  // Dev feature: phone verification code country code allowlist.
  public readonly phoneCountryCodeAllowlist = this.isDevFeaturesEnabled
    ? parsePhoneCountryCodeAllowlist(getEnvAsStringArray('PHONE_COUNTRY_CODE_ALLOWLIST'))
    : [];

  /** Enables protected app local development without Cloud-only behavior. */
  public readonly isProtectedAppLocalDevEnabled =
    !this.isProduction && yes(getEnv('PROTECTED_APP_LOCAL_DEV'));

  /**
   * Indicates whether this Logto instance supports multiple custom domains.
   *
   * **NOTE: Only available to enterprise customers running private instances that need this feature.**
   *
   * Controlled by the `MULTIPLE_CUSTOM_DOMAINS_ENABLED` environment variable. When enabled, the instance
   * can operate with multiple custom domains across both development and production tenants.
   */
  public readonly isMultipleCustomDomainsEnabled = yes(getEnv('MULTIPLE_CUSTOM_DOMAINS_ENABLED'));

  // eslint-disable-next-line unicorn/consistent-function-scoping
  public readonly databaseUrl = tryThat(() => assertEnv('DB_URL'), throwErrorWithDsnMessage);
  public readonly developmentTenantId = getEnv('DEVELOPMENT_TENANT_ID');
  /** @deprecated Use the built-in user default role configuration (`Roles.isDefault`) instead. */
  public readonly userDefaultRoleNames = getEnvAsStringArray('USER_DEFAULT_ROLE_NAMES');
  public readonly developmentUserId = getEnv('DEVELOPMENT_USER_ID');

  /**
   * The public key self-hosted license keys are verified against, as a serialized ES256 public
   * JWK. It replaces the public key built into Logto, so unit and integration tests — and a
   * developer running the Logto Cloud license service locally — can install keys they signed
   * themselves.
   *
   * Ignored in production, on the same terms as `DEVELOPMENT_USER_ID`: the consumer decides
   * whether to honor it, so that the reason it is ignored can be reported where it is read. Anyone
   * who can set an environment variable on a self-hosted instance can also patch its code, so this
   * is a guardrail against an accidental or copy-pasted configuration rather than a security
   * boundary: it keeps "which keys does this instance trust" answerable from the Logto version
   * alone.
   */
  public readonly selfHostedLicensePublicKey = getEnv('SELF_HOSTED_LICENSE_PUBLIC_KEY');

  /**
   * Override for the root directory containing `build-manifest.json` and `build-manifest.sig`.
   * Ignored in production outside integration tests.
   */
  public readonly buildManifestRoot = getEnv('BUILD_MANIFEST_ROOT');

  public readonly trustProxyHeader = yes(getEnv('TRUST_PROXY_HEADER'));
  public readonly ignoreConnectorVersionCheck = yes(getEnv('IGNORE_CONNECTOR_VERSION_CHECK'));
  public readonly injectedHeaderMappingJson = getEnv('INJECTED_HEADER_MAPPING_JSON');
  public readonly debugInjectedHeadersJson = getEnv('DEBUG_INJECTED_HEADERS_JSON');

  /** Maximum number of tenants to keep in the tenant pool. */
  public readonly tenantPoolSize = Number(getEnv('TENANT_POOL_SIZE', '100'));
  /** Maximum number of clients to keep in a single database pool (i.e. per `Tenant` class). */
  public readonly databasePoolSize = Number(getEnv('DATABASE_POOL_SIZE', '20'));

  public readonly databaseConnectionTimeout = Number(getEnv('DATABASE_CONNECTION_TIMEOUT', '5000'));
  /**
   * PostgreSQL statement timeout in milliseconds.
   *
   * - Provide a numeric string (for example, `"5000"`) to send that timeout value.
   * - Use `"DISABLE_TIMEOUT"` to omit the startup parameter so server defaults apply
   *   (helps with PgBouncer/RDS Proxy).
   * - If unset or invalid, Slonik uses its default timeout of 60000 ms (1 minute).
   */
  public readonly databaseStatementTimeout = parseTimeoutEnv(getEnv('DATABASE_STATEMENT_TIMEOUT'));

  /**
   * Global switch for enabling/disabling case-sensitive usernames.
   *
   * @deprecated Superseded by per-tenant `signInExperience.usernamePolicy.caseSensitive`.
   * AND-combined as a runtime override: `false` forces case-insensitive for every tenant.
   * Slated for removal in the next major.
   */
  public readonly isCaseSensitiveUsername = yes(getEnv('CASE_SENSITIVE_USERNAME', 'true'));

  /**
   * The API key for status endpoint protection. If it's set, requests to the status endpoint may
   * supply the key in the header for receiving response with additional details.
   *
   * @optional
   */
  public readonly statusApiKey = getEnv('STATUS_API_KEY');

  /** The write-only key for PostHog integration. */
  public readonly posthogPublicKey = process.env.POSTHOG_PUBLIC_KEY;
  /** The PostHog host URL for SDK to send events to. */
  public readonly posthogPublicHost = process.env.POSTHOG_PUBLIC_HOST;

  /**
   * The Redis endpoint (optional). If it's set, the central cache mechanism will be automatically enabled.
   *
   * You can set it to a truthy value like `true` or `1` to enable cache with the default Redis URL.
   */
  public readonly redisUrl = getEnv('REDIS_URL');

  /**
   * Default grace period for private signing key rotation, in seconds.
   * Cloud can configure a safe platform-wide default, while OSS/self-host deployments
   * may opt in through environment configuration.
   */
  public readonly privateKeyRotationGracePeriod = parseNonNegativeIntegerEnv(
    getEnv('PRIVATE_KEY_ROTATION_GRACE_PERIOD', '0')
  );

  /**
   * Seconds to wait before accepting requests. During a rolling deployment, this gives traffic time
   * to settle while the previous instance keeps serving.
   */
  public readonly startupDelaySeconds = parseNonNegativeIntegerEnv(getEnv('STARTUP_DELAY_SECONDS'));

  public get dbUrl(): string {
    return this.databaseUrl;
  }

  public get endpoint(): URL {
    return this.urlSet.endpoint;
  }

  /**
   * For cloud use only.
   * Define regional Azure function app endpoint and key to enable the Logto Azure Functions integration.
   * This is the prerequisite of the calling on `@logto/azure-functions`.
   */
  public get azureFunctionAppEndpoint() {
    return getEnv('AZURE_FUNCTION_APP_ENDPOINT');
  }

  public get azureFunctionAppKey() {
    return getEnv('AZURE_FUNCTION_APP_KEY');
  }

  /**
   * For cloud use only.
   * Define regional Untrusted Azure function app endpoint and key to enable the Logto Azure Functions integration for untrusted operations.
   */
  public get azureFunctionUntrustedAppEndpoint() {
    return getEnv('AZURE_FUNCTION_UNTRUSTED_APP_ENDPOINT');
  }

  public get azureFunctionUntrustedAppKey() {
    return getEnv('AZURE_FUNCTION_UNTRUSTED_APP_KEY');
  }

  /**
   * For cloud use only.
   * The per-deployment script-runner Worker endpoint. When set, the Cloud script-run path calls
   * the Worker directly instead of detouring through the cloud service, which is pinned to a
   * single region while the Worker is reachable from Cloudflare's edge everywhere.
   */
  public get scriptRunnerEndpoint() {
    return getEnv('SCRIPT_RUNNER_ENDPOINT');
  }

  /**
   * The key encryption key (KEK) for the secret vault.
   * It is used to encrypt and decrypt secret DEKs (data encryption keys) in the secret vault.
   */
  public get secretVaultKek() {
    return getEnv('SECRET_VAULT_KEK');
  }

  constructor() {
    if (this.isPathBasedMultiTenancy) {
      console.warn(
        '\n****** LOGTO WARNING ******\n\n' +
          'Path-based multi-tenancy is an internal dev-only feature. It is unstable and not intended for production use.\n\n' +
          'Known issues:\n\n' +
          '- Sign-in experience is unavailable in user tenants.\n' +
          '- The Admin Console may display incorrect user endpoints on multiple pages, such as guide, config, etc.' +
          ' This issue is caused by the native URL constructor new URL(), which overrides the base pathname.\n\n' +
          '****** END LOGTO WARNING ******\n'
      );
    }

    if (process.env.CASE_SENSITIVE_USERNAME !== undefined && !this.isCaseSensitiveUsername) {
      console.warn(
        '[deprecated] CASE_SENSITIVE_USERNAME=false overrides every tenant to case-insensitive' +
          ' username matching, ignoring the per-tenant username policy. Configure case sensitivity' +
          ' per-tenant via Sign-in experience > Username policy, then remove this env var.'
      );
    }
  }
}
