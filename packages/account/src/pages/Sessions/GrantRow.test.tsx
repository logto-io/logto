import { fireEvent, render, within } from '@testing-library/react';

import { setupI18nForTesting } from '@ac/jest.setup';

import GrantRow from './GrantRow';
import { type GrantedAppRow } from './utils';

const mockEnv = { isDevFeaturesEnabled: false };

jest.mock('@ac/constants/env', () => ({
  __esModule: true,
  get isDevFeaturesEnabled() {
    return mockEnv.isDevFeaturesEnabled;
  },
}));

const baseApp: GrantedAppRow = {
  id: 'app-1',
  applicationId: 'app-1',
  applicationName: 'Third-party app',
  iat: 1_800_000_000,
  grantIds: ['grant-1'],
  organizations: [
    { id: 'org-1', name: 'Org One' },
    { id: 'org-2', name: 'Org Two' },
  ],
};

describe('<GrantRow />', () => {
  beforeAll(async () => {
    await setupI18nForTesting({
      translation: {
        account_center: {
          sessions: {
            connected_organizations: 'Connected organizations',
            revoke_grant: 'Remove',
            revoke_organization: 'Remove',
          },
        },
      },
    });
  });

  beforeEach(() => {
    // eslint-disable-next-line @silverhand/fp/no-mutation -- toggle feature flag per test case
    mockEnv.isDevFeaturesEnabled = true;
  });

  it('renders connected organizations and triggers single-org revocation callback', () => {
    const onRevoke = jest.fn();
    const onRevokeOrganization = jest.fn();

    const { getByText, getAllByRole } = render(
      <GrantRow
        isEditable
        app={baseApp}
        isRemoving={false}
        onRevoke={onRevoke}
        onRevokeOrganization={onRevokeOrganization}
      />
    );

    expect(getByText('Connected organizations')).not.toBeNull();
    const items = getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(within(items[0]!).getByText('Org One')).not.toBeNull();
    expect(within(items[1]!).getByText('Org Two')).not.toBeNull();

    fireEvent.click(within(items[1]!).getByRole('button', { name: 'Remove' }));

    expect(onRevokeOrganization).toHaveBeenCalledWith({ id: 'org-2', name: 'Org Two' });
    expect(onRevoke).not.toHaveBeenCalled();
  });

  it('displays connected organizations but hides revoke buttons when not editable', () => {
    const { getByText, queryByRole } = render(
      <GrantRow
        app={baseApp}
        isEditable={false}
        isRemoving={false}
        onRevoke={jest.fn()}
        onRevokeOrganization={jest.fn()}
      />
    );

    expect(getByText('Connected organizations')).not.toBeNull();
    expect(getByText('Org One')).not.toBeNull();
    expect(queryByRole('button')).toBeNull();
  });

  it.each([
    ['absent organizations', { ...baseApp, organizations: undefined }],
    ['empty organizations', { ...baseApp, organizations: [] }],
    [
      'CIMD dynamic app',
      {
        ...baseApp,
        id: 'https://client.example.com/oauth/metadata.json',
        applicationId: 'https://client.example.com/oauth/metadata.json',
      },
    ],
  ])('does not render connected organizations for %s', (_label, app) => {
    const { queryByText, queryByRole } = render(
      <GrantRow
        isEditable
        app={app}
        isRemoving={false}
        onRevoke={jest.fn()}
        onRevokeOrganization={jest.fn()}
      />
    );

    expect(queryByText('Connected organizations')).toBeNull();
    expect(queryByRole('list')).toBeNull();
  });

  it('does not render connected organizations when dev features are disabled', () => {
    // eslint-disable-next-line @silverhand/fp/no-mutation -- test legacy flag-off behavior
    mockEnv.isDevFeaturesEnabled = false;

    const { queryByText, queryByRole } = render(
      <GrantRow
        isEditable
        app={baseApp}
        isRemoving={false}
        onRevoke={jest.fn()}
        onRevokeOrganization={jest.fn()}
      />
    );

    expect(queryByText('Connected organizations')).toBeNull();
    expect(queryByRole('list')).toBeNull();
  });

  it('disables overlapping revoke actions while removing an organization or the app', () => {
    const { getAllByRole, rerender } = render(
      <GrantRow
        isEditable
        app={baseApp}
        isRemoving={false}
        removingOrganizationId="org-1"
        onRevoke={jest.fn()}
        onRevokeOrganization={jest.fn()}
      />
    );

    const [appButton, orgOneButton, orgTwoButton] = getAllByRole('button');
    expect(appButton).toHaveProperty('disabled', true);
    expect(orgOneButton).toHaveProperty('disabled', true);
    expect(orgTwoButton).toHaveProperty('disabled', false);

    rerender(
      <GrantRow
        isEditable
        isRemoving
        app={baseApp}
        onRevoke={jest.fn()}
        onRevokeOrganization={jest.fn()}
      />
    );

    for (const button of getAllByRole('button')) {
      expect(button).toHaveProperty('disabled', true);
    }
  });
});
