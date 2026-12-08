import { createAuthenticatedKy } from './base-ky';
import { revokeApplication, revokeApplicationConsentOrganization } from './sessions';

const mockDelete = jest.fn();

jest.mock('./base-ky', () => ({
  createAuthenticatedKy: jest.fn(() => ({
    delete: mockDelete,
  })),
}));

const mockCreateAuthenticatedKy = createAuthenticatedKy as jest.MockedFunction<
  typeof createAuthenticatedKy
>;

describe('sessions API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDelete.mockResolvedValue(null);
  });

  it('encodes applicationId and organizationId when revoking an organization consent', async () => {
    await revokeApplicationConsentOrganization('access-token', 'app/1', 'org/1?a=b');

    expect(mockCreateAuthenticatedKy).toHaveBeenCalledWith('access-token');
    expect(mockDelete).toHaveBeenCalledWith(
      '/api/my-account/applications/app%2F1/consent-organizations/org%2F1%3Fa%3Db'
    );
  });

  it('encodes applicationId (including CIMD URLs) when revoking an application', async () => {
    const cimdClientId = 'https://client.example.com/oauth/metadata.json';

    await revokeApplication('access-token', cimdClientId);

    expect(mockCreateAuthenticatedKy).toHaveBeenCalledWith('access-token');
    expect(mockDelete).toHaveBeenCalledWith(
      `/api/my-account/applications/${encodeURIComponent(cimdClientId)}`
    );
  });
});
