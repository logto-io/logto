import { ReservedResource } from '@logto/core-kit';
import type { ConsentInfoResponse, MissingResourceScopes, RequestErrorBody } from '@logto/schemas';
import { fireEvent, waitFor } from '@testing-library/react';
import { HTTPError } from 'ky';

import UserInteractionContextProvider from '@/Providers/UserInteractionContextProvider';
import renderWithPageContext from '@/__mocks__/RenderWithPageContext';
import SettingsProvider from '@/__mocks__/RenderWithPageContext/SettingsProvider';
import { consent, getConsentInfo } from '@/apis/consent';
import { abortInteraction } from '@/apis/experience';
import { searchKeys } from '@/shared/utils/search-parameters';

import Consent from '.';

jest.mock('@/apis/consent', () => ({
  consent: jest.fn(),
  getConsentInfo: jest.fn(),
}));

jest.mock('@/apis/experience', () => ({
  ...jest.requireActual('@/apis/experience'),
  abortInteraction: jest.fn(),
}));

const mockedConsent = consent as jest.MockedFunction<typeof consent>;
const mockedGetConsentInfo = getConsentInfo as jest.MockedFunction<typeof getConsentInfo>;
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
  organizationConsent: true,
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
    it('keeps the bound organization read-only and submits user and organization scopes separately from OIDC scopes', async () => {
      mockedGetConsentInfo.mockResolvedValueOnce({
        ...baseConsentInfo,
        organizationId: 'org_bound',
        missingOIDCScope: ['email'],
        missingResourceScopes: [
          orgScope('write:member', 'Write members'),
          createScope('projects', 'Projects API', 'read:project', 'Read projects'),
        ],
        organizations: [
          {
            id: 'org_bound',
            name: 'Bound Org',
            isOrganizationConsented: true,
            missingResourceScopes: [orgScope('write:member', 'Write members')],
            consentedResourceScopes: [
              orgScope('read:member', 'Read members'),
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

      expect(queryByText('description.consented')).toBeNull();
      expect(queryByText('description.new_permissions_requested')).not.toBeNull();
      expect(queryByText('description.already_approved_permissions')).not.toBeNull();
      expect(queryByText('Write members')).not.toBeNull();
      fireEvent.click(getByText('User Scopes'));
      expect(queryByText('user_scopes.descriptions.email')).not.toBeNull();
      fireEvent.click(getByText('Projects API'));
      expect(queryByText('Read projects')).not.toBeNull();

      // Clicking the bound org card must not open a picker modal
      fireEvent.click(getByText('Bound Org'));
      expect(queryByPlaceholderText('description.search_organizations')).toBeNull();

      fireEvent.click(getByText('action.authorize'));
      await waitFor(() => {
        expect(mockedConsent).toHaveBeenCalledWith('org_bound', {
          organizationConsent: true,
          approvedScopes: {
            user: { 'https://projects.example.com': ['read:project'] },
            organization: {
              [ReservedResource.Organization]: ['write:member', 'read:member'],
              'https://api_1.example.com': ['read:invoice'],
            },
          },
        });
      });
    });

    it('aborts only when the non-member chooses to return to the app', async () => {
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

      const { getByRole, queryByText } = renderConsent();

      await waitFor(() => {
        expect(queryByText('error.organization_access_denied')).not.toBeNull();
      });

      expect(queryByText('error.organization_membership_required')).not.toBeNull();
      expect(
        getByRole('link', { name: 'action.use_another_account' }).getAttribute('href')
      ).toMatch(/^\/sign-in/);
      expect(queryByText('action.authorize')).toBeNull();
      expect(mockedAbortInteraction).not.toHaveBeenCalled();
      expect(replace).not.toHaveBeenCalled();

      fireEvent.click(getByRole('button', { name: 'action.return_to_app' }));
      await waitFor(() => {
        expect(replace).toHaveBeenCalledWith(
          'https://example.com/callback?error=access_denied&state=abc'
        );
      });
      expect(mockedAbortInteraction).toHaveBeenCalledTimes(1);
    });
  });

  describe('Picker Mode', () => {
    const alpha = {
      id: 'a',
      name: 'Alpha',
      isOrganizationConsented: true,
      missingResourceScopes: [orgScope('write:member', 'Write members')],
      consentedResourceScopes: [],
    };

    it('keeps a user permission visible when the selected organization requests it too', async () => {
      const sharedScope = createScope('api_1', 'Billing API', 'read:invoice', 'Read invoices');
      mockedGetConsentInfo.mockResolvedValueOnce({
        ...baseConsentInfo,
        missingResourceScopes: [sharedScope],
        organizations: [
          { ...alpha, isOrganizationConsented: false, missingResourceScopes: [sharedScope] },
        ],
      });

      const { findByText, getByText, getAllByText } = renderConsent();
      await findByText('description.authorize_personal_data_usage');
      expect(getAllByText('Read invoices')).toHaveLength(1);
      fireEvent.click(getByText('description.select_an_organization'));
      fireEvent.click(getByText('Alpha'));
      expect(getAllByText('Read invoices')).toHaveLength(2);
    });

    it('continues with previously approved organization access even without individual scopes', async () => {
      mockedGetConsentInfo.mockResolvedValueOnce({
        ...baseConsentInfo,
        organizations: [{ ...alpha, missingResourceScopes: [] }],
      });
      mockedConsent.mockResolvedValueOnce({ redirectTo: baseConsentInfo.redirectUri! });
      const { findByText } = renderConsent();
      fireEvent.click(await findByText('action.continue'));
      await waitFor(() => {
        expect(mockedConsent).toHaveBeenCalledWith('a', {
          organizationConsent: true,
          approvedScopes: { user: {}, organization: {} },
        });
      });
    });

    it.each([
      { missingOIDCScope: ['email'] },
      {
        missingResourceScopes: [
          createScope('api_1', 'Billing API', 'read:invoice', 'Read invoices'),
        ],
      },
    ])('still requires authorization for new user permissions: %o', async (permissions) => {
      mockedGetConsentInfo.mockResolvedValueOnce({
        ...baseConsentInfo,
        ...permissions,
        organizations: [{ ...alpha, missingResourceScopes: [] }],
      });
      const { findByText, getByText } = renderConsent();
      await findByText('Alpha');
      expect(getByText('action.authorize')).toBeTruthy();
    });

    it('preselects the first approved organization without reordering the picker', async () => {
      const beta = {
        id: 'b',
        name: 'Beta',
        isOrganizationConsented: true,
        missingResourceScopes: [],
        consentedResourceScopes: [orgScope('read:member', 'Read members')],
      };
      mockedGetConsentInfo.mockResolvedValueOnce({
        ...baseConsentInfo,
        organizations: [alpha, beta, { ...beta, id: 'c', name: 'Gamma' }],
      });
      mockedConsent.mockResolvedValueOnce({ redirectTo: baseConsentInfo.redirectUri! });
      const { findByText, getByText, getByRole, queryByText } = renderConsent();
      await findByText('action.continue');
      fireEvent.click(getByText('Beta'));
      expect(getByRole('dialog', { hidden: true }).textContent).toMatch(/Alpha.*Beta.*Gamma/);
      fireEvent.click(getByText('Alpha'));
      expect(queryByText('Read members')).toBeNull();
      expect(getByText('Write members')).toBeTruthy();
      fireEvent.click(getByText('action.authorize'));
      await waitFor(() => {
        expect(mockedConsent).toHaveBeenCalledWith('a', {
          organizationConsent: true,
          approvedScopes: {
            user: {},
            organization: { [ReservedResource.Organization]: ['write:member'] },
          },
        });
      });
      expect(mockedGetConsentInfo).toHaveBeenCalledTimes(1);
    });

    it.each([alpha, { ...alpha, isOrganizationConsented: false, missingResourceScopes: [] }])(
      'requires an explicit choice for a single organization needing consent: %o',
      async (organization) => {
        mockedGetConsentInfo.mockResolvedValueOnce({
          ...baseConsentInfo,
          organizations: [organization],
        });
        const { findByRole, getByText } = renderConsent();
        const authorize = await findByRole('button', { name: 'action.authorize' });
        expect(authorize.hasAttribute('disabled')).toBe(true);
        fireEvent.click(getByText('description.select_an_organization'));
        fireEvent.click(getByText('Alpha'));
        expect(getByText('action.authorize')).toBeTruthy();
        expect(authorize.hasAttribute('disabled')).toBe(false);
      }
    );

    it.each(['registered', 'https://client.example.com/metadata.json'])(
      'keeps the legacy default and submission for %s without the server marker',
      async (id) => {
        mockedGetConsentInfo.mockResolvedValueOnce({
          ...baseConsentInfo,
          organizationConsent: undefined,
          application: { id, name: 'Legacy' },
          organizations: [{ id: 'a', name: 'Alpha' }],
        });
        mockedConsent.mockResolvedValueOnce({ redirectTo: baseConsentInfo.redirectUri! });
        const { findByText, getByText } = renderConsent();
        await findByText('Alpha');
        fireEvent.click(getByText('action.authorize'));
        await waitFor(() => {
          expect(mockedConsent).toHaveBeenCalledWith('a');
        });
      }
    );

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
        expect(mockedConsent).toHaveBeenCalledWith(undefined, {
          organizationConsent: true,
          approvedScopes: { user: {}, organization: {} },
        });
      });
    });
  });
});
