import { RoleType } from '@logto/schemas';
import { render, screen } from '@testing-library/react';
import { useOutletContext } from 'react-router-dom';

import { type EnvTestUtils } from '@/test-utils/env';

import RolePermissions from '.';

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/components/Region', () => ({ defaultRegionName: 'US' }));

jest.mock('react-router-dom', () => ({
  ...jest.requireActual<Record<string, unknown>>('react-router-dom'),
  useOutletContext: jest.fn(),
}));

jest.mock('swr', () => ({
  __esModule: true,
  default: () => ({ data: [[], 0], mutate: jest.fn() }),
}));

jest.mock('@/hooks/use-api', () => ({
  __esModule: true,
  default: () => ({ delete: jest.fn() }),
}));

jest.mock('@/hooks/use-search-parameters-watcher', () => ({
  __esModule: true,
  default: () => [{ page: 1, keyword: '' }, jest.fn()],
}));

jest.mock('@/components/PermissionsTable', () => ({
  __esModule: true,
  default: ({ deletionText }: { readonly deletionText: { readonly confirmation: string } }) => (
    <div data-testid="deletion-confirmation">{deletionText.confirmation}</div>
  ),
}));

jest.mock('./components/AssignPermissionsModal', () => ({
  __esModule: true,
  default: () => null,
}));

const mockedUseOutletContext = jest.mocked(useOutletContext);

describe('RolePermissions', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('uses M2M-specific permission removal copy for machine-to-machine roles', () => {
    mockedUseOutletContext.mockReturnValue({
      role: { id: 'role-m2m', type: RoleType.MachineToMachine },
    });

    render(<RolePermissions />);

    expect(screen.getByTestId('deletion-confirmation').textContent).toBe(
      'role_details.permission.m2m_deletion_description'
    );
  });

  it('keeps user-oriented permission removal copy for user roles', () => {
    mockedUseOutletContext.mockReturnValue({
      role: { id: 'role-user', type: RoleType.User },
    });

    render(<RolePermissions />);

    expect(screen.getByTestId('deletion-confirmation').textContent).toBe(
      'role_details.permission.deletion_description'
    );
  });
});
