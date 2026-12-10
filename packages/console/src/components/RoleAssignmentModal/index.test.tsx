import {
  ApplicationType,
  RoleType,
  type ApplicationApiResponse,
  type UserProfileResponse,
} from '@logto/schemas';
import { render, screen } from '@testing-library/react';
import { type ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';

import { type EnvTestUtils, mockEnv, resetMockEnv } from '@/test-utils/env';

import RoleAssignmentModal from '.';

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/components/Region', () => ({ defaultRegionName: 'US' }));
jest.mock('@/utils/subscription', () => ({ isPaidPlan: () => false }));
jest.mock('@/components/FeatureTag', () => ({ CombinedAddOnAndFeatureTag: () => null }));
jest.mock('react-modal', () => ({
  __esModule: true,
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/RolesTransfer', () => ({
  __esModule: true,
  default: () => <div data-testid="roles-transfer" />,
}));
jest.mock('@/hooks/use-api', () => ({
  __esModule: true,
  default: () => ({ post: jest.fn() }),
}));
jest.mock('@/scss/modal.module.scss', () => ({}));

const m2mApplication = {
  id: 'app-1',
  name: 'M2M Service',
  type: ApplicationType.MachineToMachine,
} as unknown as ApplicationApiResponse;

const userProfile = {
  id: 'user-1',
  username: 'alice',
} as unknown as UserProfileResponse;

describe('RoleAssignmentModal', () => {
  beforeEach(() => {
    resetMockEnv();
  });

  it('clarifies multi-role scope union for M2M apps when dev features are enabled', () => {
    mockEnv({ isDevFeaturesEnabled: true });

    render(
      <MemoryRouter>
        <RoleAssignmentModal
          entity={m2mApplication}
          type={RoleType.MachineToMachine}
          onClose={jest.fn()}
        />
      </MemoryRouter>
    );

    expect(
      screen.getByText('admin_console.application_details.roles.assign_subtitle_with_union')
    ).toBeTruthy();
  });

  it('keeps the original M2M subtitle when dev features are off', () => {
    mockEnv({ isDevFeaturesEnabled: false });

    render(
      <MemoryRouter>
        <RoleAssignmentModal
          entity={m2mApplication}
          type={RoleType.MachineToMachine}
          onClose={jest.fn()}
        />
      </MemoryRouter>
    );

    expect(
      screen.getByText('admin_console.application_details.roles.assign_subtitle')
    ).toBeTruthy();
  });

  it('keeps the user role subtitle when dev features are enabled', () => {
    mockEnv({ isDevFeaturesEnabled: true });

    render(
      <MemoryRouter>
        <RoleAssignmentModal entity={userProfile} type={RoleType.User} onClose={jest.fn()} />
      </MemoryRouter>
    );

    expect(screen.getByText('admin_console.user_details.roles.assign_subtitle')).toBeTruthy();
  });
});
