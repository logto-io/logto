import { getDynamicAppDisplayName, normalizeGrantRows, type AccountGrant } from './utils';

const clientId = 'https://client.example.com/oauth/metadata.json';

const createGrant = ({
  id,
  applicationId,
  applicationName,
  iat,
  organizations,
}: {
  id: string;
  applicationId: string;
  applicationName: string;
  iat: number;
  organizations?: AccountGrant['organizations'];
}): AccountGrant => ({
  id,
  payload: {
    exp: 1_900_000_000,
    iat,
    jti: `${id}-jti`,
    kind: 'Grant',
    clientId: applicationId,
    accountId: 'user-id',
  },
  expiresAt: 1_900_000_000,
  application: { id: applicationId, name: applicationName },
  ...(organizations ? { organizations } : undefined),
});

describe('getDynamicAppDisplayName', () => {
  it('should return the snapshot name when present', () => {
    expect(getDynamicAppDisplayName(clientId, 'Example App')).toBe('Example App');
  });

  it('should return the identifier host when the name is the identifier fallback', () => {
    expect(getDynamicAppDisplayName(clientId, clientId)).toBe('client.example.com');
  });

  it('should return the identifier host when the name is empty', () => {
    expect(getDynamicAppDisplayName(clientId, '')).toBe('client.example.com');
  });

  it('should return the identifier host when the name is omitted', () => {
    expect(getDynamicAppDisplayName(clientId)).toBe('client.example.com');
  });

  it('should keep a non-default port as part of the host', () => {
    expect(getDynamicAppDisplayName('https://client.example.com:8443/metadata.json')).toBe(
      'client.example.com:8443'
    );
  });

  it('should render a malformed identifier as-is instead of throwing', () => {
    expect(getDynamicAppDisplayName('https://')).toBe('https://');
  });
});

describe('normalizeGrantRows', () => {
  it('should merge and deduplicate consented organizations across grants for the same app', () => {
    const rows = normalizeGrantRows([
      createGrant({
        id: 'grant-1',
        applicationId: 'app-1',
        applicationName: 'Third-party app',
        iat: 200,
        organizations: [
          { id: 'org-1', name: 'Org One' },
          { id: 'org-2', name: 'Org Two' },
        ],
      }),
      createGrant({
        id: 'grant-2',
        applicationId: 'app-1',
        applicationName: 'Third-party app',
        iat: 100,
        organizations: [
          { id: 'org-2', name: 'Org Two' },
          { id: 'org-3', name: 'Org Three' },
        ],
      }),
    ]);

    expect(rows).toEqual([
      {
        id: 'app-1',
        applicationId: 'app-1',
        applicationName: 'Third-party app',
        iat: 100,
        grantIds: ['grant-1', 'grant-2'],
        organizations: [
          { id: 'org-1', name: 'Org One' },
          { id: 'org-2', name: 'Org Two' },
          { id: 'org-3', name: 'Org Three' },
        ],
      },
    ]);
  });

  it('should preserve empty organizations and omit organizations when absent', () => {
    const rows = normalizeGrantRows([
      createGrant({
        id: 'grant-empty',
        applicationId: 'app-empty',
        applicationName: 'App Without Orgs',
        iat: 300,
        organizations: [],
      }),
      createGrant({
        id: 'grant-cimd',
        applicationId: clientId,
        applicationName: 'Dynamic App',
        iat: 200,
      }),
    ]);

    expect(rows).toEqual([
      {
        id: 'app-empty',
        applicationId: 'app-empty',
        applicationName: 'App Without Orgs',
        iat: 300,
        grantIds: ['grant-empty'],
        organizations: [],
      },
      {
        id: clientId,
        applicationId: clientId,
        applicationName: 'Dynamic App',
        iat: 200,
        grantIds: ['grant-cimd'],
      },
    ]);
  });
});
