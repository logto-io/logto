import { ReservedResource } from '@logto/core-kit';
import type {
  ConsentInfoResponse,
  MissingResourceScopes,
  OrganizationConsentScopesResponse,
  RequestErrorBody,
} from '@logto/schemas';
import { fireEvent, waitFor } from '@testing-library/react';
import { HTTPError } from 'ky';

import UserInteractionContextProvider from '@/Providers/UserInteractionContextProvider';
import renderWithPageContext from '@/__mocks__/RenderWithPageContext';
import SettingsProvider from '@/__mocks__/RenderWithPageContext/SettingsProvider';
import { consent, getConsentInfo, getOrganizationConsentScopes } from '@/apis/consent';
import { abortInteraction } from '@/apis/experience';
import { searchKeys } from '@/shared/utils/search-parameters';

import Consent from '.';

const envState = { isDevFeaturesEnabled: true };

jest.mock('@/constants/env', () => ({
  get isDevFeaturesEnabled() {
    return envState.isDevFeaturesEnabled;
  },
}));

jest.mock('@/apis/consent', () => ({
  consent: jest.fn(),
  getConsentInfo: jest.fn(),
  getOrganizationConsentScopes: jest.fn(),
}));

jest.mock('@/apis/experience', () => ({
  ...jest.requireActual('@/apis/experience'),
  abortInteraction: jest.fn(),
}));

const mockedConsent = consent as jest.MockedFunction<typeof consent>;
const mockedGetConsentInfo = getConsentInfo as jest.MockedFunction<typeof getConsentInfo>;
const mockedGetOrgScopes = getOrganizationConsentScopes as jest.MockedFunction<
  typeof getOrganizationConsentScopes
>;
const mockedAbortInteraction = abortInteraction as jest.MockedFunction<typeof abortInteraction>;

const originalLocation = window.location;
const assign = jest.fn();
const replace = jest.fn();

const createScope = (
  resourceId: string,
  resourceName: string,
  scopeName: string,
  description: string
): MissingResourceScopes => ({
  resource: {
    id: resourceId,
    name: resourceName,
    indicator:
      resourceId === ReservedResource.Organization
        ? ReservedResource.Organization
        : `https://${resourceId}.example.com`,
  },
  scopes: [{ id: `scope_${scopeName}`, name: scopeName, description }],
});

const orgScope = (name: string, description: string) =>
  createScope(ReservedResource.Organization, ReservedResource.Organization, name, description);

const baseConsentInfo: ConsentInfoResponse = {
  application: {
    id: 'app_registered',
    name: 'Registered App',
    displayName: null,
    privacyPolicyUrl: null,
    termsOfUseUrl: null,
  },
  user: {
    id: 'user_id',
    name: null,
    avatar: null,
    username: 'user',
    primaryEmail: 'user@example.com',
    primaryPhone: null,
  },
  missingOIDCScope: [],
  missingResourceScopes: [],
  redirectUri: 'https://example.com/callback',
};

const createHttpError = (body: RequestErrorBody, status = 403) =>
  new HTTPError(
    {
      status,
      statusText: 'Forbidden',
      json: async () => body,
      clone: () => ({ json: async () => body }),
    } as Response,
    {} as Request,
    {} as ConstructorParameters<typeof HTTPError>[2]
  );

const createDeferred = <T,>() => {
  const holder: { resolve?: (value: T) => void; reject?: (error: unknown) => void } = {};
  const promise = new Promise<T>((resolve, reject) => {
    // eslint-disable-next-line @silverhand/fp/no-mutation -- test deferred helper captures promise callbacks
    holder.resolve = resolve;
    // eslint-disable-next-line @silverhand/fp/no-mutation -- test deferred helper captures promise callbacks
    holder.reject = reject;
  });

  return {
    promise,
    resolve: (value: T) => {
      holder.resolve?.(value);
    },
    reject: (error: unknown) => {
      holder.reject?.(error);
    },
  };
};

const renderConsent = () =>
  renderWithPageContext(
    <SettingsProvider>
      <UserInteractionContextProvider>
        <Consent />
      </UserInteractionContextProvider>
    </SettingsProvider>
  );

describe('Consent incremental organization consent', () => {
  beforeAll(() => {
    // eslint-disable-next-line @silverhand/fp/no-mutating-methods -- stage window.location for redirect assertions
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: {
        assign,
        replace,
        origin: 'http://localhost',
        search: `?${searchKeys.appId}=app_registered`,
      },
    });
  });

  beforeEach(() => {
    // eslint-disable-next-line @silverhand/fp/no-mutation -- reset dev feature toggle per test
    envState.isDevFeaturesEnabled = true;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  afterAll(() => {
    // eslint-disable-next-line @silverhand/fp/no-mutating-methods -- restore window.location
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: originalLocation,
    });
  });

  describe('Bound Mode', () => {
    it('renders read-only bound org card with separated scopes and submits organizationConsent: true', async () => {
      mockedGetConsentInfo.mockResolvedValueOnce({
        ...baseConsentInfo,
        organizationId: 'org_bound',
        organizations: [
          {
            id: 'org_bound',
            name: 'Bound Org',
            isConnected: true,
            missingResourceScopes: [orgScope('write:member', 'Write members')],
            consentedResourceScopes: [
              createScope('api_1', 'Billing API', 'read:invoice', 'Read invoices'),
            ],
          },
        ],
      });
      mockedConsent.mockResolvedValueOnce({ redirectTo: 'https://example.com/callback?code=1' });

      const { getByText, queryByText, queryByPlaceholderText } = renderConsent();

      await waitFor(() => {
        expect(queryByText('Bound Org')).not.toBeNull();
      });

      expect(queryByText('description.organization_connected')).not.toBeNull();
      expect(queryByText('description.new_permissions_requested')).not.toBeNull();
      expect(queryByText('description.already_approved_permissions')).not.toBeNull();
      expect(queryByText('Write members')).not.toBeNull();

      // Clicking the bound org card must not open a picker modal
      fireEvent.click(getByText('Bound Org'));
      expect(queryByPlaceholderText('description.search_organizations')).toBeNull();

      fireEvent.click(getByText('action.authorize'));
      await waitFor(() => {
        expect(mockedConsent).toHaveBeenCalledWith('org_bound', { organizationConsent: true });
      });
      expect(mockedGetOrgScopes).not.toHaveBeenCalled();
    });

    it('renders non-member denial state without auto-redirect and aborts only on manual back click', async () => {
      mockedGetConsentInfo.mockRejectedValueOnce(
        createHttpError({
          code: 'organization.require_membership',
          data: undefined,
          message: 'The user must be a member of the organization to proceed.',
        })
      );
      mockedAbortInteraction.mockResolvedValueOnce({
        redirectTo: 'https://example.com/callback?error=access_denied&state=abc',
      });

      const { getByText, queryByText } = renderConsent();

      await waitFor(() => {
        expect(queryByText('error.organization_access_denied')).not.toBeNull();
      });

      expect(queryByText('error.organization_membership_required')).not.toBeNull();
      expect(queryByText('action.use_another_account')).not.toBeNull();
      expect(queryByText('action.authorize')).toBeNull();
      expect(mockedAbortInteraction).not.toHaveBeenCalled();
      expect(replace).not.toHaveBeenCalled();

      fireEvent.click(getByText('action.back'));
      await waitFor(() => {
        expect(replace).toHaveBeenCalledWith(
          'https://example.com/callback?error=access_denied&state=abc'
        );
      });
      expect(mockedAbortInteraction).toHaveBeenCalledTimes(1);
    });
  });

  describe('Picker Mode', () => {
    const pickerConsentInfo: ConsentInfoResponse = {
      ...baseConsentInfo,
      organizations: [
        {
          id: 'org_a',
          name: 'Alpha Org',
          isConnected: false,
          missingResourceScopes: [orgScope('read:member', 'Read members')],
          consentedResourceScopes: [],
        },
        { id: 'org_b', name: 'Beta Org', isConnected: true },
        { id: 'org_c', name: 'Gamma Org', isConnected: false },
      ],
    };

    it('loads scopes on demand with Authorize guard, caches results, and handles rapid org switches', async () => {
      mockedGetConsentInfo.mockResolvedValueOnce(pickerConsentInfo);
      const deferredB = createDeferred<OrganizationConsentScopesResponse>();
      const deferredC = createDeferred<OrganizationConsentScopesResponse>();
      mockedGetOrgScopes
        .mockReturnValueOnce(deferredB.promise)
        .mockReturnValueOnce(deferredC.promise);
      mockedConsent.mockResolvedValueOnce({ redirectTo: 'https://example.com/callback?code=2' });

      const { getByText, queryByText } = renderConsent();

      await waitFor(() => {
        expect(queryByText('Alpha Org')).not.toBeNull();
      });
      expect(queryByText('Read members')).not.toBeNull();
      expect(mockedGetOrgScopes).not.toHaveBeenCalled();

      // Switch Alpha -> Beta (starts slow fetch)
      fireEvent.click(getByText('Alpha Org'));
      fireEvent.click(getByText('Beta Org'));

      const authorizeButton = getByText('action.authorize').closest('button')!;
      expect(authorizeButton.disabled).toBe(true);
      expect(mockedGetOrgScopes).toHaveBeenCalledWith('org_b');

      fireEvent.click(authorizeButton);
      expect(mockedConsent).not.toHaveBeenCalled();

      // Rapidly switch Beta -> Gamma before Beta resolves
      fireEvent.click(getByText('Beta Org'));
      fireEvent.click(getByText('Gamma Org'));
      expect(mockedGetOrgScopes).toHaveBeenCalledWith('org_c');

      // Gamma resolves first -> displays Gamma's scopes and enables Authorize
      deferredC.resolve({
        isConnected: false,
        missingResourceScopes: [createScope('api_c', 'Gamma API', 'read:gamma', 'Read gamma')],
        consentedResourceScopes: [],
      });
      await waitFor(() => {
        expect(queryByText('Read gamma')).not.toBeNull();
      });
      expect(authorizeButton.disabled).toBe(false);

      // Stale Beta response arrives later -> keeps Gamma active and caches Beta
      deferredB.resolve({
        isConnected: true,
        missingResourceScopes: [],
        consentedResourceScopes: [createScope('api_b', 'Beta API', 'read:beta', 'Read beta')],
      });
      await waitFor(() => {
        expect(queryByText('Read gamma')).not.toBeNull();
      });
      expect(queryByText('Read beta')).toBeNull();

      // Switch back to Beta -> instant cache hit, zero extra fetches
      fireEvent.click(getByText('Gamma Org'));
      fireEvent.click(getByText('Beta Org'));
      await waitFor(() => {
        expect(queryByText('Read beta')).not.toBeNull();
      });
      expect(queryByText('description.already_approved_permissions')).not.toBeNull();
      expect(mockedGetOrgScopes).toHaveBeenCalledTimes(2);

      fireEvent.click(authorizeButton);
      await waitFor(() => {
        expect(mockedConsent).toHaveBeenCalledWith('org_b', { organizationConsent: true });
      });
    });

    it('sorts unconnected orgs first and ignores stale errors while recovering on retry', async () => {
      mockedGetConsentInfo.mockResolvedValueOnce({
        ...baseConsentInfo,
        organizations: [
          {
            id: 'org_connected',
            name: 'Connected Org',
            isConnected: true,
            missingResourceScopes: [],
            consentedResourceScopes: [orgScope('read:member', 'Read members')],
          },
          { id: 'org_new', name: 'Unconnected Org', isConnected: false },
        ],
      });
      mockedGetOrgScopes.mockRejectedValueOnce(new Error('Network error')).mockResolvedValueOnce({
        isConnected: false,
        missingResourceScopes: [createScope('api_n', 'New API', 'write:new', 'Write new')],
        consentedResourceScopes: [],
      });

      const { getByText, queryByText } = renderConsent();

      // Unconnected Org is pre-selected ahead of Connected Org and fetches its scopes on demand
      await waitFor(() => {
        expect(queryByText('description.load_organization_permissions_failed')).not.toBeNull();
      });
      expect(queryByText('Unconnected Org')).not.toBeNull();
      const authorizeButton = getByText('action.authorize').closest('button')!;
      expect(authorizeButton.disabled).toBe(true);

      fireEvent.click(getByText('action.retry'));
      await waitFor(() => {
        expect(queryByText('Write new')).not.toBeNull();
      });
      expect(authorizeButton.disabled).toBe(false);
    });
  });

  describe('0-org user and legacy/CIMD preservation', () => {
    it('hides org selector for 0-org user and still submits organizationConsent: true', async () => {
      mockedGetConsentInfo.mockResolvedValueOnce({ ...baseConsentInfo, organizations: [] });
      mockedConsent.mockResolvedValueOnce({ redirectTo: 'https://example.com/callback?code=0' });

      const { getByText, queryByText } = renderConsent();
      await waitFor(() => {
        expect(queryByText('action.authorize')).not.toBeNull();
      });

      expect(queryByText('description.authorize_organization_access')).toBeNull();
      fireEvent.click(getByText('action.authorize'));
      await waitFor(() => {
        expect(mockedConsent).toHaveBeenCalledWith(undefined, { organizationConsent: true });
      });
    });

    it('preserves legacy behavior for CIMD clients and when isDevFeaturesEnabled is false', async () => {
      const legacyOrgs = [
        {
          id: 'org_1',
          name: 'Legacy Org',
          isConnected: true,
          missingResourceScopes: [orgScope('read:org', 'Read org')],
          consentedResourceScopes: [createScope('api_1', 'API', 'read:api', 'Read API')],
        },
      ];

      // 1. CIMD client with dev features ON
      mockedGetConsentInfo.mockResolvedValueOnce({
        ...baseConsentInfo,
        application: {
          ...baseConsentInfo.application,
          id: 'https://client.example.com/oauth/metadata.json',
          name: 'CIMD Client',
        },
        organizations: legacyOrgs,
      });
      mockedConsent.mockResolvedValueOnce({ redirectTo: 'https://example.com/callback?code=cimd' });

      const cimdRender = renderConsent();
      await waitFor(() => {
        expect(cimdRender.queryByText('Legacy Org')).not.toBeNull();
      });
      expect(cimdRender.queryByText('description.organization_connected')).toBeNull();
      expect(cimdRender.queryByText('description.already_approved_permissions')).toBeNull();
      fireEvent.click(cimdRender.getByText('action.authorize'));
      await waitFor(() => {
        expect(mockedConsent).toHaveBeenCalledWith('org_1');
      });
      cimdRender.unmount();

      // 2. Registered app with dev features OFF
      jest.clearAllMocks();
      // eslint-disable-next-line @silverhand/fp/no-mutation -- simulate production flag off
      envState.isDevFeaturesEnabled = false;
      mockedGetConsentInfo.mockResolvedValueOnce({
        ...baseConsentInfo,
        organizationId: 'org_1',
        organizations: legacyOrgs,
      });
      mockedConsent.mockResolvedValueOnce({ redirectTo: 'https://example.com/callback?code=leg' });

      const flagOffRender = renderConsent();
      await waitFor(() => {
        expect(flagOffRender.queryByText('Legacy Org')).not.toBeNull();
      });
      expect(flagOffRender.queryByText('description.organization_connected')).toBeNull();
      expect(flagOffRender.queryByText('description.new_permissions_requested')).toBeNull();
      fireEvent.click(flagOffRender.getByText('action.authorize'));
      await waitFor(() => {
        expect(mockedConsent).toHaveBeenCalledWith('org_1');
      });
      expect(mockedGetOrgScopes).not.toHaveBeenCalled();
    });
  });
});
