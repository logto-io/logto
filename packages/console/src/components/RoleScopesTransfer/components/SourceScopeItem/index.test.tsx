import {
  getManagementApiResourceIndicator,
  ManagementApiScope,
  type Resource,
  type ScopeResponse,
} from '@logto/schemas';
import { fireEvent, render, screen } from '@testing-library/react';

import { type EnvTestUtils, mockEnv, resetMockEnv } from '@/test-utils/env';

import SourceScopeItem from '.';

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/components/Region', () => ({ defaultRegionName: 'US' }));
jest.mock('@/scss/modal.module.scss', () => ({}));

const scope = {
  id: 'scope-id',
  name: 'read:customer_support_analytics_dashboard_development',
} as unknown as ScopeResponse;

const managementApiResource: Resource = {
  tenantId: 'default',
  id: 'management-api',
  indicator: getManagementApiResourceIndicator('default'),
  name: 'Logto Management API',
  accessTokenTtl: 3600,
  isDefault: false,
};

const managementApiDescription = 'Read users and profiles.';

const managementApiScope: ScopeResponse = {
  tenantId: 'default',
  id: 'mapi-read-users',
  resourceId: managementApiResource.id,
  name: ManagementApiScope.ReadUsers,
  description: managementApiDescription,
  createdAt: 0,
  resource: managementApiResource,
};

describe('SourceScopeItem', () => {
  beforeEach(() => {
    resetMockEnv();
  });

  it('exposes the full scope name through the native title', () => {
    render(<SourceScopeItem scope={scope} isSelected={false} onSelect={jest.fn()} />);

    expect(screen.getByTitle(scope.name)).toBeTruthy();
  });

  it('shows Management API scope description in a hover tooltip when flag is on', () => {
    mockEnv({ isDevFeaturesEnabled: true });

    render(<SourceScopeItem scope={managementApiScope} isSelected={false} onSelect={jest.fn()} />);

    const nameButton = screen.getByRole('button', { name: managementApiScope.name });
    expect(nameButton.getAttribute('title')).toBeNull();

    fireEvent.mouseEnter(nameButton.parentElement!.parentElement!);
    expect(screen.getByText(managementApiDescription)).toBeTruthy();
  });

  it('keeps native title for Management API scopes when flag is off', () => {
    mockEnv({ isDevFeaturesEnabled: false });

    render(<SourceScopeItem scope={managementApiScope} isSelected={false} onSelect={jest.fn()} />);

    expect(screen.getByTitle(managementApiScope.name)).toBeTruthy();
    expect(screen.queryByText(managementApiDescription)).toBeNull();
  });
});
