import api from './api';
import { consent, getConsentInfo, getOrganizationConsentScopes } from './consent';

jest.mock('./api', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
  },
}));

const mockedGet = api.get as jest.Mock;
const mockedPost = api.post as jest.Mock;

describe('consent API client', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('fetches consent info from GET /api/interaction/consent', async () => {
    const response = { application: { id: 'app_1', name: 'App' } };
    mockedGet.mockReturnValueOnce({ json: jest.fn().mockResolvedValueOnce(response) });

    await expect(getConsentInfo()).resolves.toEqual(response);
    expect(mockedGet).toHaveBeenCalledWith('/api/interaction/consent');
  });

  it('fetches per-organization consent scopes with encoded organizationId', async () => {
    const response = {
      isConnected: true,
      missingResourceScopes: [],
      consentedResourceScopes: [],
    };
    mockedGet.mockReturnValueOnce({ json: jest.fn().mockResolvedValueOnce(response) });

    await expect(getOrganizationConsentScopes('org/with space')).resolves.toEqual(response);
    expect(mockedGet).toHaveBeenCalledWith(
      '/api/interaction/consent/organizations/org%2Fwith%20space'
    );
  });

  it('omits organizationConsent when calling consent without options (legacy)', async () => {
    mockedPost.mockReturnValueOnce({
      json: jest.fn().mockResolvedValueOnce({ redirectTo: 'https://example.com/callback' }),
    });

    await consent('org_1');

    expect(mockedPost).toHaveBeenCalledWith('/api/interaction/consent', {
      json: {
        organizationIds: ['org_1'],
      },
    });
  });

  it('sends organizationConsent when provided', async () => {
    mockedPost.mockReturnValueOnce({
      json: jest.fn().mockResolvedValueOnce({ redirectTo: 'https://example.com/callback' }),
    });

    await consent('org_1', { organizationConsent: true });

    expect(mockedPost).toHaveBeenCalledWith('/api/interaction/consent', {
      json: {
        organizationIds: ['org_1'],
        organizationConsent: true,
      },
    });
  });

  it('supports 0-organization incremental consent submission', async () => {
    mockedPost.mockReturnValueOnce({
      json: jest.fn().mockResolvedValueOnce({ redirectTo: 'https://example.com/callback' }),
    });

    await consent(undefined, { organizationConsent: true });

    expect(mockedPost).toHaveBeenCalledWith('/api/interaction/consent', {
      json: {
        organizationIds: undefined,
        organizationConsent: true,
      },
    });
  });
});
