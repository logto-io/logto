import { ReservedResource } from '@logto/core-kit';
import { type MissingResourceScopes } from '@logto/schemas';

import {
  getClientIdentifierHost,
  getRedirectUriOrigin,
  sortOrganizationResourceScopes,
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
});
