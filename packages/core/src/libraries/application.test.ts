import { OrganizationScopes, Scopes } from '@logto/schemas';

import type Queries from '#src/tenants/Queries.js';
import { MockQueries } from '#src/test-utils/tenant.js';

import { createApplicationLibrary } from './application.js';

const { jest } = import.meta;

const createLibrary = ({
  organizationScopes = [],
  organizationResourceScopes = [],
  resources = {},
}: {
  organizationScopes?: Array<{ id: string; name: string }>;
  organizationResourceScopes?: Array<{ id: string; name: string; resourceId: string }>;
  resources?: Record<string, { id: string; indicator: string }>;
} = {}) => {
  const resourceMap = new Map(Object.entries(resources));
  const findResourcesByIds = jest.fn(async (ids: string[]) =>
    ids.flatMap((id) => {
      const resource = resourceMap.get(id);

      return resource ? [resource] : [];
    })
  );
  const queries = new MockQueries({
    resources: {
      findResourcesByIds:
        findResourcesByIds as unknown as Queries['resources']['findResourcesByIds'],
    },
  });

  const getOrgScopes = jest
    .spyOn(queries.applications.userConsentOrganizationScopes, 'getEntities')
    .mockResolvedValue([organizationScopes.length, organizationScopes as never]);
  const getOrgResourceScopes = jest
    .spyOn(queries.applications.userConsentOrganizationResourceScopes, 'getEntities')
    .mockResolvedValue([organizationResourceScopes.length, organizationResourceScopes as never]);
  const getPersonalScopes = jest
    .spyOn(queries.applications.userConsentResourceScopes, 'getEntities')
    .mockRejectedValue(new Error('personal resource scopes should not be queried'));

  return {
    library: createApplicationLibrary(queries),
    getOrgScopes,
    getOrgResourceScopes,
    getPersonalScopes,
    findResourcesByIds,
  };
};

describe('createApplicationLibrary -> getApplicationEnabledOrganizationConsentScopes()', () => {
  const applicationId = 'third-party-app-id';

  it('derives org scopes and resource scopes grouped by indicator without reading personal scopes', async () => {
    const { library, getOrgScopes, getOrgResourceScopes, getPersonalScopes, findResourcesByIds } =
      createLibrary({
        organizationScopes: [
          { id: 'os-1', name: 'read:member' },
          { id: 'os-2', name: 'manage:member' },
        ],
        organizationResourceScopes: [
          { id: 's-1', name: 'read:project', resourceId: 'res-1' },
          { id: 's-2', name: 'write:project', resourceId: 'res-1' },
          { id: 's-3', name: 'read:invoice', resourceId: 'res-2' },
        ],
        resources: {
          'res-1': { id: 'res-1', indicator: 'https://api.example.com' },
          'res-2': { id: 'res-2', indicator: 'https://billing.example.com' },
        },
      });

    await expect(
      library.getApplicationEnabledOrganizationConsentScopes(applicationId)
    ).resolves.toEqual({
      organizationScopes: ['read:member', 'manage:member'],
      resourceScopes: {
        'https://api.example.com': ['read:project', 'write:project'],
        'https://billing.example.com': ['read:invoice'],
      },
    });
    expect(getOrgScopes).toHaveBeenCalledWith(OrganizationScopes, { applicationId });
    expect(getOrgResourceScopes).toHaveBeenCalledWith(Scopes, { applicationId });
    expect(getPersonalScopes).not.toHaveBeenCalled();
    expect(findResourcesByIds).toHaveBeenCalledWith(['res-1', 'res-2']);
  });

  it('skips resources deleted between scope and resource lookups without throwing', async () => {
    const { library, findResourcesByIds } = createLibrary({
      organizationScopes: [{ id: 'os-1', name: 'read:member' }],
      organizationResourceScopes: [
        { id: 's-1', name: 'read:project', resourceId: 'res-1' },
        { id: 's-2', name: 'read:deleted', resourceId: 'res-deleted' },
      ],
      resources: {
        'res-1': { id: 'res-1', indicator: 'https://api.example.com' },
      },
    });

    await expect(
      library.getApplicationEnabledOrganizationConsentScopes(applicationId)
    ).resolves.toEqual({
      organizationScopes: ['read:member'],
      resourceScopes: {
        'https://api.example.com': ['read:project'],
      },
    });
    expect(findResourcesByIds).toHaveBeenCalledWith(['res-1', 'res-deleted']);
  });

  it('returns empty [] and {} when no org-level consent scopes are configured', async () => {
    const { library, findResourcesByIds } = createLibrary();

    await expect(
      library.getApplicationEnabledOrganizationConsentScopes(applicationId)
    ).resolves.toEqual({
      organizationScopes: [],
      resourceScopes: {},
    });
    expect(findResourcesByIds).not.toHaveBeenCalled();
  });
});
