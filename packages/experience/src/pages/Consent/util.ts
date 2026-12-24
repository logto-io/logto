import { ReservedResource } from '@logto/core-kit';
import { type MissingResourceScopes, type PublicOrganization } from '@logto/schemas';

/**
 * We need to hide the query params and path from the redirectUri for security reasons when displaying it to the user.
 *
 * if the redirectUri is a http url, we should return the origin
 * Otherwise return the original uri. e.g. native schema io.logto://callback
 */
export const getRedirectUriOrigin = (redirectUri: string) => {
  const url = new URL(redirectUri);

  // If the redirectUri is a http url, we should return the origin
  if (url.protocol.startsWith('http')) {
    return url.origin;
  }

  // Otherwise return the original uri. e.g. native schema io.logto://callback
  return redirectUri;
};

/**
 * The host of a client identifier URL, e.g. `client.example.com` for
 * `https://client.example.com/oauth/metadata.json`.
 *
 * The path is dropped: whoever controls the host controls every path under it, so the path carries
 * no identity of its own — and it is where the identifier's length comes from. A non-default port
 * is kept, as it belongs to the origin the document is served from.
 */
export const getClientIdentifierHost = (clientIdentifier: string) => new URL(clientIdentifier).host;

export const getOrganizationConsentStatus = ({
  isOrganizationConsented,
  missingResourceScopes,
}: PublicOrganization) => {
  if (!isOrganizationConsented) {
    return 'consent_required';
  }

  return missingResourceScopes?.length ? 'new_permissions_requested' : 'consented';
};

/** Insert pending permissions first so APIs with only prior approvals come last. */
export const mergeResourceScopes = (
  missingResourceScopes: readonly MissingResourceScopes[] = [],
  consentedResourceScopes: readonly MissingResourceScopes[] = []
) => {
  const groups = new Map(
    missingResourceScopes.map(({ resource, scopes }) => [
      resource.indicator,
      { resource, scopes: scopes.map((scope) => ({ ...scope, isConsented: false })) },
    ])
  );

  for (const { resource, scopes } of consentedResourceScopes) {
    const pending = groups.get(resource.indicator)?.scopes ?? [];
    groups.set(resource.indicator, {
      resource,
      scopes: [...pending, ...scopes.map((scope) => ({ ...scope, isConsented: true }))],
    });
  }

  return Array.from(groups.values());
};

export const getScopeNamesByResource = (
  missingResourceScopes?: readonly MissingResourceScopes[],
  consentedResourceScopes?: readonly MissingResourceScopes[]
) =>
  Object.fromEntries(
    mergeResourceScopes(missingResourceScopes, consentedResourceScopes).map(
      ({ resource, scopes }) => [resource.indicator, scopes.map(({ name }) => name)]
    )
  );

/**
 * Filter out empty resource scope groups and sort organization scopes (`ReservedResource.Organization`)
 * ahead of API resource scopes.
 */
export const sortOrganizationResourceScopes = (
  resourceScopes: readonly MissingResourceScopes[] | undefined
): MissingResourceScopes[] =>
  (resourceScopes ?? [])
    .filter(({ scopes }) => scopes.length > 0)
    .slice()
    .sort(({ resource: resourceA }, { resource: resourceB }) => {
      if (resourceA.id === ReservedResource.Organization) {
        return -1;
      }
      return resourceB.id === ReservedResource.Organization ? 1 : 0;
    });
