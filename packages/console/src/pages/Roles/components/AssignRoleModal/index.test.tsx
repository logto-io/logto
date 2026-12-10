import { RoleType, type Role } from '@logto/schemas';
import { render, screen } from '@testing-library/react';
import { type ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';

import { type EnvTestUtils, mockEnv, resetMockEnv } from '@/test-utils/env';

import AssignRoleModal from '.';

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/components/Region', () => ({ defaultRegionName: 'US' }));
jest.mock('@/utils/subscription', () => ({ isPaidPlan: () => false }));
jest.mock('@/components/FeatureTag', () => ({ CombinedAddOnAndFeatureTag: () => null }));
jest.mock('react-modal', () => ({
  __esModule: true,
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/EntitiesTransfer', () => ({
  __esModule: true,
  default: () => <div data-testid="entities-transfer" />,
}));
jest.mock('@/hooks/use-api', () => ({
  __esModule: true,
  default: () => ({ post: jest.fn() }),
}));
jest.mock('@/scss/modal.module.scss', () => ({}));

const m2mRole: Role = {
  tenantId: 'default',
  id: 'role-m2m',
  name: 'M2M Reader',
  description: 'Read-only M2M role',
  type: RoleType.MachineToMachine,
  isDefault: false,
};

const userRole: Role = {
  tenantId: 'default',
  id: 'role-user',
  name: 'Editor',
  description: 'User editor role',
  type: RoleType.User,
  isDefault: false,
};

describe('AssignRoleModal', () => {
  beforeEach(() => {
    resetMockEnv();
  });

  it('clarifies multi-role scope union for M2M roles when flag is on', () => {
    mockEnv({ isDevFeaturesEnabled: true });

    render(
      <MemoryRouter>
        <AssignRoleModal role={m2mRole} onClose={jest.fn()} />
      </MemoryRouter>
    );

    expect(
      screen.getByText('admin_console.role_details.applications.assign_subtitle_with_union')
    ).toBeTruthy();
  });

  it('keeps the original M2M subtitle when flag is off', () => {
    mockEnv({ isDevFeaturesEnabled: false });

    render(
      <MemoryRouter>
        <AssignRoleModal role={m2mRole} onClose={jest.fn()} />
      </MemoryRouter>
    );

    expect(
      screen.getByText('admin_console.role_details.applications.assign_subtitle')
    ).toBeTruthy();
  });

  it('keeps the user subtitle for user roles when flag is on', () => {
    mockEnv({ isDevFeaturesEnabled: true });

    render(
      <MemoryRouter>
        <AssignRoleModal role={userRole} onClose={jest.fn()} />
      </MemoryRouter>
    );

    expect(screen.getByText('admin_console.role_details.users.assign_subtitle')).toBeTruthy();
  });
});
