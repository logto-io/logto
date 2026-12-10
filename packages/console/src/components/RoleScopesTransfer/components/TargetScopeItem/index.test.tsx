import {
  getManagementApiResourceIndicator,
  ManagementApiScope,
  type Resource,
  type ScopeResponse,
} from '@logto/schemas';
import { fireEvent, render, screen } from '@testing-library/react';

import { type EnvTestUtils, mockEnv, resetMockEnv } from '@/test-utils/env';

import TargetScopeItem from '.';

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/components/Region', () => ({ defaultRegionName: 'US' }));
jest.mock('@/scss/modal.module.scss', () => ({}));

const scope = {
  id: 'scope-id',
  name: 'read:customer_support_analytics_dashboard_development',
  resource: { name: 'Acme Payments Platform - Development' },
} as unknown as ScopeResponse;

const managementApiResource: Resource = {
  tenantId: 'default',
  id: 'management-api',
  indicator: getManagementApiResourceIndicator('default'),
  name: 'Logto Management API',
  accessTokenTtl: 3600,
  isDefault: false,
};

const managementApiDescription = 'Read users, user profiles, identities, sessions, and grants.';

const managementApiScope: ScopeResponse = {
  tenantId: 'default',
  id: 'mapi-read-users',
  resourceId: managementApiResource.id,
  name: ManagementApiScope.ReadUsers,
  description: managementApiDescription,
  createdAt: 0,
  resource: managementApiResource,
};

describe('TargetScopeItem', () => {
  beforeEach(() => {
    resetMockEnv();
  });

  it('exposes the full scope and resource names through the native titles', () => {
    render(<TargetScopeItem scope={scope} onDelete={jest.fn()} />);

    expect(screen.getByTitle(scope.name)).toBeTruthy();
    expect(screen.getByTitle(scope.resource.name)).toBeTruthy();
  });

  it('shows Management API scope description without parentheses and tooltip on hover', () => {
    mockEnv({ isDevFeaturesEnabled: true });

    render(<TargetScopeItem scope={managementApiScope} onDelete={jest.fn()} />);

    expect(screen.queryByText(`(${managementApiResource.name})`)).toBeNull();
    const descriptionElement = screen.getByText(managementApiDescription);
    expect(descriptionElement).toBeTruthy();

    fireEvent.mouseEnter(descriptionElement.parentElement!);
    expect(screen.getAllByText(managementApiDescription)).toHaveLength(2);
  });

  it('keeps parenthesized resource name for Management API scopes when flag is off', () => {
    mockEnv({ isDevFeaturesEnabled: false });

    render(<TargetScopeItem scope={managementApiScope} onDelete={jest.fn()} />);

    expect(screen.getByTitle(managementApiResource.name)).toBeTruthy();
    expect(screen.getByText(`(${managementApiResource.name})`)).toBeTruthy();
    expect(screen.queryByText(managementApiDescription)).toBeNull();
  });
});
