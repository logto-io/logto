import { ReservedResource } from '@logto/core-kit';
import { type MissingResourceScopes } from '@logto/schemas';
import { fireEvent } from '@testing-library/react';

import renderWithPageContext from '@/__mocks__/RenderWithPageContext';

import OrganizationSelector, { type Organization } from '.';

const orgScopeGroup = (name: string, description: string): MissingResourceScopes => ({
  resource: {
    id: ReservedResource.Organization,
    name: ReservedResource.Organization,
    indicator: ReservedResource.Organization,
  },
  scopes: [{ id: `scope_${name}`, name, description }],
});

const apiScopeGroup = (
  id: string,
  resourceName: string,
  scopeName: string,
  description: string
): MissingResourceScopes => ({
  resource: {
    id,
    name: resourceName,
    indicator: `https://${id}.example.com`,
  },
  scopes: [{ id: `scope_${scopeName}`, name: scopeName, description }],
});

describe('OrganizationSelector', () => {
  it('renders a read-only bound organization card with connected badge and no selector modal', () => {
    const boundOrg: Organization = {
      id: 'org_bound',
      name: 'Acme Corp',
      isConnected: true,
      missingResourceScopes: [orgScopeGroup('write:member', 'Write members')],
      consentedResourceScopes: [
        apiScopeGroup('api_1', 'Projects API', 'read:project', 'Read projects'),
      ],
    };

    const onSelect = jest.fn();
    const { queryByText, queryByRole } = renderWithPageContext(
      <OrganizationSelector
        isIncrementalConsentEnabled
        isReadOnly
        organizations={[boundOrg]}
        selectedOrganization={boundOrg}
        onSelect={onSelect}
      />
    );

    expect(queryByText('Acme Corp')).not.toBeNull();
    expect(queryByText('description.organization_connected')).not.toBeNull();
    expect(queryByText('description.new_permissions_requested')).not.toBeNull();
    expect(queryByText('description.already_approved_permissions')).not.toBeNull();
    expect(queryByText('Write members')).not.toBeNull();
    // Clicking the read-only org card does not open a selector or invoke onSelect
    fireEvent.click(queryByText('Acme Corp')!);
    expect(queryByRole('textbox')).toBeNull();
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('separates first-time, incremental, and already-approved permissions uniformly for org and API scopes', () => {
    // 1. First-time consent (only missing scopes)
    const firstTimeOrg: Organization = {
      id: 'org_1',
      name: 'Org One',
      isConnected: false,
      missingResourceScopes: [
        apiScopeGroup('api_1', 'Projects API', 'read:project', 'Read projects'),
        orgScopeGroup('read:member', 'Read members'),
      ],
      consentedResourceScopes: [],
    };

    const firstRender = renderWithPageContext(
      <OrganizationSelector
        isIncrementalConsentEnabled
        organizations={[firstTimeOrg]}
        selectedOrganization={firstTimeOrg}
        onSelect={jest.fn()}
      />
    );

    expect(firstRender.queryByText('description.new_permissions_requested')).not.toBeNull();
    expect(firstRender.queryByText('description.already_approved_permissions')).toBeNull();
    expect(firstRender.queryByText('description.organization_scopes')).not.toBeNull();
    expect(firstRender.queryByText('Projects API')).not.toBeNull();
    firstRender.unmount();

    // 2. Cross-device / prompt=consent confirmation (only already-approved scopes)
    const approvedOnlyOrg: Organization = {
      id: 'org_2',
      name: 'Org Two',
      isConnected: true,
      missingResourceScopes: [],
      consentedResourceScopes: [
        apiScopeGroup('api_1', 'Projects API', 'read:project', 'Read projects'),
      ],
    };

    const approvedRender = renderWithPageContext(
      <OrganizationSelector
        isIncrementalConsentEnabled
        organizations={[approvedOnlyOrg]}
        selectedOrganization={approvedOnlyOrg}
        onSelect={jest.fn()}
      />
    );

    expect(approvedRender.queryByText('description.new_permissions_requested')).toBeNull();
    expect(approvedRender.queryByText('description.already_approved_permissions')).not.toBeNull();
    // Single already-approved group auto-expands when there are no new permissions
    expect(approvedRender.queryByText('Read projects')).not.toBeNull();
    approvedRender.unmount();
  });

  it('supports search filtering by name and id, connected badges, and empty search state in modal', () => {
    const organizations: Organization[] = [
      { id: 'org_alpha', name: 'Alpha Team', isConnected: false, missingResourceScopes: [] },
      { id: 'org_beta_42', name: 'Beta Workspace', isConnected: true, missingResourceScopes: [] },
    ];
    const onSelect = jest.fn();

    const { getByText, getByPlaceholderText, queryByText, getAllByText } = renderWithPageContext(
      <OrganizationSelector
        isIncrementalConsentEnabled
        organizations={organizations}
        selectedOrganization={organizations[0]}
        onSelect={onSelect}
      />
    );

    // Trigger card shows Alpha Team (unconnected -> no badge)
    expect(queryByText('description.organization_connected')).toBeNull();

    // Open picker modal
    fireEvent.click(getByText('Alpha Team'));

    const searchInput = getByPlaceholderText('description.search_organizations');
    expect(getAllByText('description.organization_connected')).toHaveLength(1);

    // Filter by organization id
    fireEvent.change(searchInput, { target: { value: 'beta_42' } });
    expect(queryByText('Beta Workspace')).not.toBeNull();

    // No match state
    fireEvent.change(searchInput, { target: { value: 'nonexistent' } });
    expect(queryByText('description.no_organizations_found')).not.toBeNull();

    // Filter by name and select
    fireEvent.change(searchInput, { target: { value: 'Beta' } });
    fireEvent.click(getByText('Beta Workspace'));
    expect(onSelect).toHaveBeenCalledWith(organizations[1]);
  });

  it('renders loading and retry states for on-demand scope fetching', () => {
    const org: Organization = { id: 'org_1', name: 'Org One', isConnected: false };
    const onRetry = jest.fn();

    const loadingRender = renderWithPageContext(
      <OrganizationSelector
        isIncrementalConsentEnabled
        isScopesLoading
        organizations={[org]}
        selectedOrganization={org}
        onSelect={jest.fn()}
      />
    );
    expect(
      loadingRender.queryByText('description.loading_organization_permissions')
    ).not.toBeNull();
    loadingRender.unmount();

    const errorRender = renderWithPageContext(
      <OrganizationSelector
        isIncrementalConsentEnabled
        hasScopesError
        organizations={[org]}
        selectedOrganization={org}
        onSelect={jest.fn()}
        onRetryLoadScopes={onRetry}
      />
    );
    expect(
      errorRender.queryByText('description.load_organization_permissions_failed')
    ).not.toBeNull();
    fireEvent.click(errorRender.getByText('action.retry'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('keeps legacy rendering unchanged when incremental consent is disabled', () => {
    const org: Organization = {
      id: 'org_1',
      name: 'Legacy Org',
      isConnected: true,
      missingResourceScopes: [orgScopeGroup('read:org', 'Read org')],
      consentedResourceScopes: [apiScopeGroup('api_1', 'Billing API', 'read:bill', 'Read bills')],
    };

    const { getByText, queryByText, queryByPlaceholderText } = renderWithPageContext(
      <OrganizationSelector organizations={[org]} selectedOrganization={org} onSelect={jest.fn()} />
    );

    expect(queryByText('description.organization_connected')).toBeNull();
    expect(queryByText('description.new_permissions_requested')).toBeNull();
    expect(queryByText('description.already_approved_permissions')).toBeNull();
    expect(queryByText('Billing API')).toBeNull();
    expect(queryByText('Read org')).not.toBeNull();

    fireEvent.click(getByText('Legacy Org'));
    expect(queryByPlaceholderText('description.search_organizations')).toBeNull();
  });
});
