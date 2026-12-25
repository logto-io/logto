import api from './api';
import { consent, getConsentInfo } from './consent';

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

  it('sends both sections with incremental consent', async () => {
    mockedPost.mockReturnValueOnce({
      json: jest.fn().mockResolvedValueOnce({ redirectTo: 'https://example.com/callback' }),
    });

    const approvedScopes = {
      user: {},
      organization: { 'https://api.projects.example.com': ['read:project'] },
    };
    await consent('org_1', { organizationConsent: true, approvedScopes });

    expect(mockedPost).toHaveBeenCalledWith('/api/interaction/consent', {
      json: {
        organizationIds: ['org_1'],
        organizationConsent: true,
        approvedScopes,
      },
    });
  });

  it('supports 0-organization incremental consent submission', async () => {
    mockedPost.mockReturnValueOnce({
      json: jest.fn().mockResolvedValueOnce({ redirectTo: 'https://example.com/callback' }),
    });

    await consent(undefined, {
      organizationConsent: true,
      approvedScopes: { user: {}, organization: {} },
    });

    expect(mockedPost).toHaveBeenCalledWith('/api/interaction/consent', {
      json: {
        organizationIds: undefined,
        organizationConsent: true,
        approvedScopes: { user: {}, organization: {} },
      },
    });
  });
});
