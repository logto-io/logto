import { ReservedResource } from '@logto/core-kit';
import { type MissingResourceScopes, type PublicOrganization } from '@logto/schemas';

import {
  buildInitialOrganizationScopesCache,
  getClientIdentifierHost,
  getRedirectUriOrigin,
  sortOrganizationResourceScopes,
  sortOrganizationsUnconnectedFirst,
} from './util';

describe('consent page utils', () => {
  it('getRedirectUriOrigin should return the origin if the redirectUri is a http url', () => {
    const redirectUri = 'https://logto.io/callback?code=123';
    const origin = getRedirectUriOrigin(redirectUri);
    expect(origin).toEqual('https://logto.io');
  });

  it('getRedirectUriOrigin should return the original uri if the redirectUri is not a http url', () => {
    const redirectUri = 'io.logto://callback?code=123';
    const origin = getRedirectUriOrigin(redirectUri);
    expect(origin).toEqual(redirectUri);
  });

  it('getClientIdentifierHost should drop the scheme and the path', () => {
    expect(getClientIdentifierHost('https://client.example.com/oauth/metadata.json')).toEqual(
      'client.example.com'
    );
  });

  it('getClientIdentifierHost should keep a non-default port', () => {
    expect(getClientIdentifierHost('https://client.example.com:8443/metadata.json')).toEqual(
      'client.example.com:8443'
    );
    expect(getClientIdentifierHost('https://client.example.com:443/metadata.json')).toEqual(
      'client.example.com'
    );
  });

  it('sortOrganizationsUnconnectedFirst places unconnected orgs ahead of connected orgs stably', () => {
    const organizations: PublicOrganization[] = [
      { id: 'org_c1', name: 'Connected 1', isConnected: true },
      { id: 'org_u1', name: 'Unconnected 1', isConnected: false },
      { id: 'org_c2', name: 'Connected 2', isConnected: true },
      { id: 'org_u2', name: 'Unconnected 2' },
    ];

    const sorted = sortOrganizationsUnconnectedFirst(organizations);

    expect(sorted.map(({ id }) => id)).toEqual(['org_u1', 'org_u2', 'org_c1', 'org_c2']);
    // Original array is not mutated
    expect(organizations.map(({ id }) => id)).toEqual(['org_c1', 'org_u1', 'org_c2', 'org_u2']);
  });

  it('sortOrganizationResourceScopes puts ReservedResource.Organization first and drops empty groups', () => {
    const scopes: MissingResourceScopes[] = [
      {
        resource: { id: 'api_1', name: 'Billing API', indicator: 'https://billing.example.com' },
        scopes: [{ id: 's1', name: 'read:invoice', description: 'Read invoices' }],
      },
      {
        resource: { id: 'api_empty', name: 'Empty API', indicator: 'https://empty.example.com' },
        scopes: [],
      },
      {
        resource: {
          id: ReservedResource.Organization,
          name: ReservedResource.Organization,
          indicator: ReservedResource.Organization,
        },
        scopes: [{ id: 's2', name: 'manage:member', description: 'Manage members' }],
      },
    ];

    const sorted = sortOrganizationResourceScopes(scopes);

    expect(sorted.map(({ resource }) => resource.id)).toEqual([
      ReservedResource.Organization,
      'api_1',
    ]);
  });

  it('buildInitialOrganizationScopesCache seeds only organizations with inline scope payloads', () => {
    const missingScopes: MissingResourceScopes[] = [
      {
        resource: {
          id: ReservedResource.Organization,
          name: ReservedResource.Organization,
          indicator: ReservedResource.Organization,
        },
        scopes: [{ id: 's1', name: 'read:org', description: 'Read org' }],
      },
    ];
    const organizations: PublicOrganization[] = [
      {
        id: 'org_1',
        name: 'Org 1',
        isConnected: false,
        missingResourceScopes: missingScopes,
        consentedResourceScopes: [],
      },
      {
        id: 'org_2',
        name: 'Org 2',
        isConnected: true,
      },
    ];

    expect(buildInitialOrganizationScopesCache(organizations)).toEqual({
      org_1: {
        isConnected: false,
        missingResourceScopes: missingScopes,
        consentedResourceScopes: [],
      },
    });
  });
});
