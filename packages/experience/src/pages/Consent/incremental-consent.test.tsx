import { ReservedResource } from '@logto/core-kit';
import type { ConsentInfoResponse, MissingResourceScopes } from '@logto/schemas';
import { fireEvent, waitFor, within } from '@testing-library/react';

import UserInteractionContextProvider from '@/Providers/UserInteractionContextProvider';
import renderWithPageContext from '@/__mocks__/RenderWithPageContext';
import SettingsProvider from '@/__mocks__/RenderWithPageContext/SettingsProvider';
import { consent, getConsentInfo } from '@/apis/consent';

import Consent from '.';

jest.mock('@/apis/consent', () => ({
  consent: jest.fn(),
  getConsentInfo: jest.fn(),
}));

jest.mock('@/hooks/use-global-redirect-to', () => jest.fn().mockReturnValue(jest.fn()));

const mockedConsent = consent as jest.MockedFunction<typeof consent>;
const mockedGetConsentInfo = getConsentInfo as jest.MockedFunction<typeof getConsentInfo>;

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

const readProjects = createScope('projects', 'Projects API', 'read:project', 'Read projects');

const baseConsentInfo: ConsentInfoResponse = {
  organizationConsent: true,
  application: { id: 'app_registered', name: 'Registered App' },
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

const renderConsent = () =>
  renderWithPageContext(
    <SettingsProvider>
      <UserInteractionContextProvider>
        <Consent />
      </UserInteractionContextProvider>
    </SettingsProvider>
  );

describe('Incremental consent', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('User API permissions', () => {
    it('labels new and approved permissions under one API and submits both from one response', async () => {
      mockedGetConsentInfo.mockResolvedValueOnce({
        ...baseConsentInfo,
        missingResourceScopes: [
          createScope('projects', 'Projects API', 'write:project', 'Edit projects'),
        ],
        consentedResourceScopes: [readProjects],
      });
      mockedConsent.mockResolvedValueOnce({ redirectTo: baseConsentInfo.redirectUri! });

      const { findByText, getAllByRole, getByText } = renderConsent();
      await findByText('Projects API');
      const [pending, approved] = getAllByRole('listitem');
      expect(within(pending!).getByText('Edit projects')).toBeTruthy();
      expect(within(pending!).getByText('description.consent_required')).toBeTruthy();
      expect(within(approved!).getByText('Read projects')).toBeTruthy();
      expect(within(approved!).getByText('description.consented')).toBeTruthy();

      fireEvent.click(getByText('action.authorize'));
      await waitFor(() => {
        expect(mockedConsent).toHaveBeenCalledWith(undefined, {
          organizationConsent: true,
          approvedScopes: {
            user: { 'https://projects.example.com': ['write:project', 'read:project'] },
            organization: {},
          },
        });
      });
      expect(mockedGetConsentInfo).toHaveBeenCalledTimes(1);
    });

    it('shows and confirms a previously approved permission even when it is the only one', async () => {
      mockedGetConsentInfo.mockResolvedValueOnce({
        ...baseConsentInfo,
        consentedResourceScopes: [readProjects],
        organizations: [],
      });
      mockedConsent.mockResolvedValueOnce({ redirectTo: baseConsentInfo.redirectUri! });

      const { findByText, getByText, getByRole } = renderConsent();
      await findByText('description.authorize_personal_data_usage');
      expect(
        getByRole('button', { name: 'Projects API description.consented', expanded: true })
      ).toBeTruthy();
      expect(getByRole('listitem').textContent).toBe('Read projects');

      fireEvent.click(getByText('action.continue'));
      await waitFor(() => {
        expect(mockedConsent).toHaveBeenCalledWith(undefined, {
          organizationConsent: true,
          approvedScopes: {
            user: { 'https://projects.example.com': ['read:project'] },
            organization: {},
          },
        });
      });
    });

    it('keeps the original user card when only the organization has an approved list', async () => {
      mockedGetConsentInfo.mockResolvedValueOnce({
        ...baseConsentInfo,
        missingOIDCScope: ['email'],
        missingResourceScopes: [readProjects],
        organizations: [
          {
            id: 'a',
            name: 'Alpha',
            isOrganizationConsented: true,
            consentedResourceScopes: [orgScope('read:member', 'Read members')],
          },
        ],
      });

      const { findByText, getByText, queryByText } = renderConsent();
      const projects = await findByText('Projects API');
      expect(queryByText('Read projects')).toBeNull();
      fireEvent.click(projects);
      expect(getByText('Read projects')).toBeTruthy();
      expect(queryByText('description.consent_required')).toBeNull();
      expect(getByText('description.consented')).toBeTruthy();
    });
  });

  describe('Bound Mode', () => {
    it('keeps the bound organization read-only and submits user and organization scopes separately from OIDC scopes', async () => {
      mockedGetConsentInfo.mockResolvedValueOnce({
        ...baseConsentInfo,
        organizationId: 'org_bound',
        missingOIDCScope: ['email'],
        missingResourceScopes: [orgScope('write:member', 'Write members')],
        consentedResourceScopes: [readProjects],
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

      const { findByText, getByText, getAllByRole, queryByText, queryByPlaceholderText } =
        renderConsent();

      await findByText('Bound Org');
      const [email, write, read] = getAllByRole('listitem');
      expect(within(email!).getByText('user_scopes.descriptions.email')).toBeTruthy();
      expect(within(email!).getByText('description.consent_required')).toBeTruthy();
      expect(within(write!).getByText('Write members')).toBeTruthy();
      expect(within(read!).getByText('Read members')).toBeTruthy();
      expect(within(read!).getByText('description.consented')).toBeTruthy();
      expect(queryByText('Read projects')).toBeNull();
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
  });

  describe('Picker Mode', () => {
    const alpha = {
      id: 'a',
      name: 'Alpha',
      isOrganizationConsented: true,
      missingResourceScopes: [orgScope('write:member', 'Write members')],
      consentedResourceScopes: [],
    };

    it('labels new organization permissions when the user has approved scopes', async () => {
      mockedGetConsentInfo.mockResolvedValueOnce({
        ...baseConsentInfo,
        consentedResourceScopes: [readProjects],
        organizations: [{ ...alpha, isOrganizationConsented: false }],
      });

      const { findByText, getByText, getAllByRole } = renderConsent();
      fireEvent.click(await findByText('description.select_an_organization'));
      fireEvent.click(getByText('Alpha'));
      const [, member] = getAllByRole('listitem');
      expect(within(member!).getByText('Write members')).toBeTruthy();
      expect(within(member!).getByText('description.consent_required')).toBeTruthy();
    });

    it('updates labels for new user permissions when the selected organization changes', async () => {
      mockedGetConsentInfo.mockResolvedValueOnce({
        ...baseConsentInfo,
        missingResourceScopes: [readProjects],
        consentedResourceScopes: [],
        organizations: [
          alpha,
          {
            ...alpha,
            id: 'b',
            name: 'Beta',
            consentedResourceScopes: [orgScope('read:member', 'Read members')],
          },
        ],
      });

      const { findByText, getByText, getAllByRole, queryByText } = renderConsent();
      await findByText('Read projects');
      expect(queryByText('description.consent_required')).toBeNull();

      fireEvent.click(getByText('description.select_an_organization'));
      fireEvent.click(getByText('Beta'));
      const [project] = getAllByRole('listitem');
      expect(within(project!).getByText('Read projects')).toBeTruthy();
      expect(within(project!).getByText('description.consent_required')).toBeTruthy();
      expect(getByText('description.consented')).toBeTruthy();

      fireEvent.click(getByText('Beta'));
      fireEvent.click(getByText('Alpha'));
      expect(getByText('Read projects')).toBeTruthy();
      expect(getByText('Write members')).toBeTruthy();
      expect(queryByText('description.consent_required')).toBeNull();
      expect(queryByText('description.consented')).toBeNull();
    });

    it('keeps a user permission visible when the selected organization requests it too', async () => {
      const sharedScope = createScope('api_1', 'Billing API', 'read:invoice', 'Read invoices');
      mockedGetConsentInfo.mockResolvedValueOnce({
        ...baseConsentInfo,
        missingResourceScopes: [sharedScope],
        consentedResourceScopes: [],
        organizations: [
          { ...alpha, isOrganizationConsented: false, missingResourceScopes: [sharedScope] },
        ],
      });

      const { findByText, getByText, getAllByText, queryByText } = renderConsent();
      await findByText('description.authorize_personal_data_usage');
      expect(queryByText('description.consent_required')).toBeNull();
      expect(queryByText('description.consented')).toBeNull();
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
        consentedResourceScopes: [readProjects],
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
      expect(getByText('Read projects')).toBeTruthy();
      fireEvent.click(getByText('action.authorize'));
      await waitFor(() => {
        expect(mockedConsent).toHaveBeenCalledWith('a', {
          organizationConsent: true,
          approvedScopes: {
            user: { 'https://projects.example.com': ['read:project'] },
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
