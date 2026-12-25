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
  it('renders a read-only bound organization card with no selector modal', () => {
    const boundOrg: Organization = {
      id: 'org_bound',
      name: 'Acme Corp',
      isOrganizationConsented: true,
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
        hasConsentedScopes
        organizations={[boundOrg]}
        selectedOrganization={boundOrg}
        onSelect={onSelect}
      />
    );

    expect(queryByText('Acme Corp')).not.toBeNull();
    expect(queryByText('description.consent_required')).not.toBeNull();
    expect(queryByText('Write members')).not.toBeNull();
    expect(
      queryByRole('button', { name: 'Projects API description.consented', expanded: false })
    ).not.toBeNull();
    expect(queryByText('Read projects')).toBeNull();

    // Clicking the read-only org card does not open a selector or invoke onSelect
    fireEvent.click(queryByText('Acme Corp')!);
    expect(queryByRole('textbox')).toBeNull();
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('expands all new permission groups without showing redundant status labels', () => {
    const firstTimeOrg: Organization = {
      id: 'org_1',
      name: 'Org One',
      isOrganizationConsented: false,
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
        hasConsentedScopes={false}
        onSelect={jest.fn()}
      />
    );

    expect(firstRender.queryByText('description.consent_required')).toBeNull();
    expect(firstRender.queryByText('description.consented')).toBeNull();
    expect(firstRender.getAllByRole('listitem').map(({ textContent }) => textContent)).toEqual([
      'Read members',
      'Read projects',
    ]);
  });

  it('lists fully approved groups last and keeps their status on the header when expanded', () => {
    const organization: Organization = {
      id: 'org_1',
      name: 'Org One',
      isOrganizationConsented: true,
      missingResourceScopes: [
        apiScopeGroup('api_1', 'Projects API', 'write:project', 'Edit projects'),
      ],
      consentedResourceScopes: [
        orgScopeGroup('read:member', 'Read members'),
        apiScopeGroup('api_1', 'Projects API', 'read:project', 'Read projects'),
      ],
    };
    const { getAllByRole, getByRole, queryByText } = renderWithPageContext(
      <OrganizationSelector
        isIncrementalConsentEnabled
        isReadOnly
        hasConsentedScopes
        organizations={[organization]}
        selectedOrganization={organization}
        onSelect={jest.fn()}
      />
    );

    const approved = getByRole('button', {
      name: 'description.organization_scopes description.consented',
      expanded: false,
    });
    expect(getAllByRole('button')).toEqual([
      getByRole('button', { name: 'Projects API', expanded: true }),
      approved,
    ]);
    expect(queryByText('Read members')).toBeNull();
    fireEvent.click(approved);
    expect(getAllByRole('listitem').at(-1)?.textContent).toBe('Read members');
  });

  it('marks the whole API as approved and expands it when it is the only group', () => {
    const approvedOnlyOrg: Organization = {
      id: 'org_2',
      name: 'Org Two',
      isOrganizationConsented: true,
      missingResourceScopes: [],
      consentedResourceScopes: [
        apiScopeGroup('api_1', 'Projects API', 'read:project', 'Read projects'),
      ],
    };

    const approvedRender = renderWithPageContext(
      <OrganizationSelector
        isIncrementalConsentEnabled
        hasConsentedScopes
        organizations={[approvedOnlyOrg]}
        selectedOrganization={approvedOnlyOrg}
        onSelect={jest.fn()}
      />
    );

    expect(
      approvedRender.getByRole('button', {
        name: 'Projects API description.consented',
        expanded: true,
      })
    ).toBeTruthy();
    expect(approvedRender.getByRole('listitem').textContent).toBe('Read projects');
  });

  it('supports search filtering by name and id, consent states, and empty search state in modal', () => {
    const organizations: Organization[] = [
      {
        id: 'org_alpha',
        name: 'Alpha Team',
        isOrganizationConsented: false,
        missingResourceScopes: [],
      },
      {
        id: 'org_beta_42',
        name: 'Beta Workspace',
        isOrganizationConsented: true,
        missingResourceScopes: [],
        consentedResourceScopes: [],
      },
      {
        id: 'org_gamma',
        name: 'Gamma',
        isOrganizationConsented: true,
        missingResourceScopes: [orgScopeGroup('read:member', 'Read members')],
        consentedResourceScopes: [],
      },
    ];
    const onSelect = jest.fn();

    // A short list is visible at a glance, so the modal has no search field
    const shortListRender = renderWithPageContext(
      <OrganizationSelector
        isIncrementalConsentEnabled
        organizations={organizations}
        selectedOrganization={organizations[0]}
        hasConsentedScopes={false}
        onSelect={jest.fn()}
      />
    );
    fireEvent.click(shortListRender.getByText('Alpha Team'));
    expect(shortListRender.queryByText('Gamma')).not.toBeNull();
    expect(shortListRender.queryByPlaceholderText('description.search_organizations')).toBeNull();
    shortListRender.unmount();

    const longList: Organization[] = [
      ...organizations,
      ...['Delta', 'Epsilon', 'Zeta', 'Eta'].map((name) => ({
        id: `org_${name.toLowerCase()}`,
        name,
        isOrganizationConsented: true,
        missingResourceScopes: [],
        consentedResourceScopes: [],
      })),
    ];

    const { getByText, getByPlaceholderText, queryByText, getAllByText } = renderWithPageContext(
      <OrganizationSelector
        isIncrementalConsentEnabled
        organizations={longList}
        selectedOrganization={organizations[0]}
        hasConsentedScopes={false}
        onSelect={onSelect}
      />
    );

    expect(queryByText('description.consented')).toBeNull();

    // Open picker modal
    fireEvent.click(getByText('Alpha Team'));

    const searchInput = getByPlaceholderText('description.search_organizations');
    expect(getAllByText('description.consented')).toHaveLength(5);
    expect(getByText('description.consent_required')).toBeTruthy();
    expect(getByText('description.new_permissions_requested')).toBeTruthy();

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

  it('keeps legacy rendering unchanged when incremental consent is disabled', () => {
    const org: Organization = {
      id: 'org_1',
      name: 'Legacy Org',
      isOrganizationConsented: true,
      missingResourceScopes: [orgScopeGroup('read:org', 'Read org')],
      consentedResourceScopes: [apiScopeGroup('api_1', 'Billing API', 'read:bill', 'Read bills')],
    };

    const { getByText, queryByText, queryByPlaceholderText } = renderWithPageContext(
      <OrganizationSelector
        organizations={[org]}
        selectedOrganization={org}
        hasConsentedScopes={false}
        onSelect={jest.fn()}
      />
    );

    expect(queryByText('description.consented')).toBeNull();
    expect(queryByText('description.consent_required')).toBeNull();
    expect(queryByText('Billing API')).toBeNull();
    expect(queryByText('Read org')).not.toBeNull();

    fireEvent.click(getByText('Legacy Org'));
    expect(queryByPlaceholderText('description.search_organizations')).toBeNull();
  });
});
