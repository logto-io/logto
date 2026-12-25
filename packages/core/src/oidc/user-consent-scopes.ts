import { ReservedResource } from '@logto/core-kit';
import { type ConsentedResourceScopes, type MissingResourceScopes } from '@logto/schemas';

/**
 * A session Grant combines user and organization scopes, so only the stored user consent
 * tells us which user permissions still need approval. Show prior approvals across requests.
 */
export const computeUserConsentScopes = ({
  enabledScopes,
  requestedScopes,
  requestedResourceIndicators,
  consentedScopes,
  legacyRejectedResourceScopes,
}: {
  enabledScopes: readonly MissingResourceScopes[];
  requestedScopes: readonly string[];
  requestedResourceIndicators: ReadonlySet<string>;
  consentedScopes: ConsentedResourceScopes;
  legacyRejectedResourceScopes: ConsentedResourceScopes;
}) => {
  const requested = new Set(requestedScopes);
  const groups = enabledScopes
    .filter(({ resource }) => resource.indicator !== ReservedResource.Organization)
    .map(({ resource, scopes }) => {
      const { indicator } = resource;
      const approved = new Set(consentedScopes[indicator]);
      // The session Grant still withholds these requested scopes until the user confirms again.
      const rejected = new Set(legacyRejectedResourceScopes[indicator]);
      const isConsented = (name: string) => approved.has(name) && !rejected.has(name);

      return {
        resource,
        missing: requestedResourceIndicators.has(indicator)
          ? scopes.filter(({ name }) => requested.has(name) && !isConsented(name))
          : [],
        consented: scopes.filter(({ name }) => isConsented(name)),
      };
    });

  return {
    missingResourceScopes: groups.flatMap(({ resource, missing }) =>
      missing.length > 0 ? [{ resource, scopes: missing }] : []
    ),
    consentedResourceScopes: groups.flatMap(({ resource, consented }) =>
      consented.length > 0 ? [{ resource, scopes: consented }] : []
    ),
  };
};
