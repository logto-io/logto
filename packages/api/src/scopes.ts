/**
 * All built-in read-only (`read:*`) Management API scopes covering read endpoints with credential
 * masking enabled. Requires a Logto version with fine-grained Management API scopes.
 */
export const readonlyManagementApiScopes = Object.freeze([
  'read:users',
  'read:organizations',
  'read:organization_roles',
  'read:organization_scopes',
  'read:sign_in_experience',
  'read:hooks',
  'read:one_time_tokens',
  'read:applications',
  'read:roles',
  'read:api_resources',
  'read:connectors',
  'read:tenant_settings',
  'read:logs',
  'read:dashboard',
] as const);

/**
 * Validates and deduplicates an explicit list of OAuth scopes while preserving order.
 * Rejects non-arrays, empty lists, and scopes that are empty or contain whitespace.
 */
export const normalizeScopes = (scopes: readonly string[]): readonly string[] => {
  if (!Array.isArray(scopes)) {
    throw new TypeError('Scopes must be a non-empty array of strings');
  }

  const uniqueScopes = new Set<string>();

  for (const scope of scopes) {
    if (typeof scope !== 'string' || scope.length === 0 || /\s/u.test(scope)) {
      throw new TypeError('Each scope must be a non-empty string without whitespace');
    }

    uniqueScopes.add(scope);
  }

  if (uniqueScopes.size === 0) {
    throw new TypeError('Scopes must not be empty');
  }

  return [...uniqueScopes];
};

/**
 * Parses a space-delimited OAuth scope string into an order-insensitive set of scopes.
 */
export const parseScopeString = (scope?: string): ReadonlySet<string> => {
  if (!scope) {
    return new Set();
  }

  return new Set(scope.trim().split(/\s+/u).filter(Boolean));
};
