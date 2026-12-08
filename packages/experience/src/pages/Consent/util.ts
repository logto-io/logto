import { ReservedResource } from '@logto/core-kit';
import {
  type MissingResourceScopes,
  type OrganizationConsentScopesResponse,
  type PublicOrganization,
} from '@logto/schemas';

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

/**
 * Sort organizations so unconnected organizations appear before already-connected ones,
 * preserving relative order within each group.
 */
export const sortOrganizationsUnconnectedFirst = (
  organizations: readonly PublicOrganization[]
): PublicOrganization[] =>
  organizations
    .slice()
    .sort((orgA, orgB) => Number(Boolean(orgA.isConnected)) - Number(Boolean(orgB.isConnected)));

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

/**
 * Seed the client-side per-organization scope cache from organizations that already carry
 * scope payloads in the initial `GET /api/interaction/consent` response.
 */
export const buildInitialOrganizationScopesCache = (
  organizations: readonly PublicOrganization[] | undefined
): Record<string, OrganizationConsentScopesResponse> => {
  if (!organizations) {
    return {};
  }

  return Object.fromEntries(
    organizations
      .filter(
        ({ missingResourceScopes, consentedResourceScopes }) =>
          missingResourceScopes !== undefined || consentedResourceScopes !== undefined
      )
      .map(({ id, isConnected, missingResourceScopes, consentedResourceScopes }) => [
        id,
        {
          isConnected: Boolean(isConnected),
          missingResourceScopes: missingResourceScopes ?? [],
          consentedResourceScopes: consentedResourceScopes ?? [],
        },
      ])
  );
};
