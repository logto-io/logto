import { errors } from 'oidc-provider';

import type Libraries from '#src/tenants/Libraries.js';
import type Queries from '#src/tenants/Queries.js';

import { saveUserConsentOrganizations } from './utils.js';

const { jest } = import.meta;

const defaultEnabledOrgScopes = {
  resourceScopes: { 'https://api.example.com': ['read:project', 'write:project'] },
  organizationScopes: ['manage:member'],
};

const createSaveOrganizationsDeps = (enabledScopes = defaultEnabledOrgScopes) => {
  const insert = jest.fn();
  const validateUserConsentOrganizationMembership = jest.fn();
  const getApplicationEnabledOrganizationConsentScopes = jest.fn().mockResolvedValue(enabledScopes);

  return {
    queries: {
      applications: { userConsentOrganizations: { insert } },
    } as unknown as Queries,
    libraries: {
      applications: {
        validateUserConsentOrganizationMembership,
        getApplicationEnabledOrganizationConsentScopes,
      },
    } as unknown as Libraries,
    insert,
    validateUserConsentOrganizationMembership,
    getApplicationEnabledOrganizationConsentScopes,
  };
};

describe('saveUserConsentOrganizations', () => {
  const applicationId = 'third-party-app-id';
  const userId = 'user-id';

  it('inserts paired resource_scopes and organization_scopes from app-enabled org config', async () => {
    const {
      queries,
      libraries,
      insert,
      validateUserConsentOrganizationMembership,
      getApplicationEnabledOrganizationConsentScopes,
    } = createSaveOrganizationsDeps();

    await saveUserConsentOrganizations({
      queries,
      libraries,
      applicationId,
      userId,
      organizationIds: ['org-1', 'org-2'],
      treatAsCimdClient: false,
    });

    expect(validateUserConsentOrganizationMembership).toHaveBeenCalledWith(userId, [
      'org-1',
      'org-2',
    ]);
    expect(getApplicationEnabledOrganizationConsentScopes).toHaveBeenCalledWith(applicationId);
    expect(insert).toHaveBeenCalledWith(
      {
        applicationId,
        userId,
        organizationId: 'org-1',
        resourceScopes: { 'https://api.example.com': ['read:project', 'write:project'] },
        organizationScopes: ['manage:member'],
      },
      {
        applicationId,
        userId,
        organizationId: 'org-2',
        resourceScopes: { 'https://api.example.com': ['read:project', 'write:project'] },
        organizationScopes: ['manage:member'],
      }
    );
  });

  it('skips table writes for CIMD clients and rejects multiple organizations', async () => {
    const { queries, libraries, insert, getApplicationEnabledOrganizationConsentScopes } =
      createSaveOrganizationsDeps();

    await saveUserConsentOrganizations({
      queries,
      libraries,
      applicationId: 'https://client.example.com/metadata.json',
      userId,
      organizationIds: ['org-1'],
      treatAsCimdClient: true,
    });

    expect(getApplicationEnabledOrganizationConsentScopes).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();

    await expect(
      saveUserConsentOrganizations({
        queries,
        libraries,
        applicationId: 'https://client.example.com/metadata.json',
        userId,
        organizationIds: ['org-1', 'org-2'],
        treatAsCimdClient: true,
      })
    ).rejects.toThrow(errors.InvalidRequest);
  });

  it('is a no-op when organizationIds is empty or undefined', async () => {
    const { queries, libraries, insert, validateUserConsentOrganizationMembership } =
      createSaveOrganizationsDeps();

    await saveUserConsentOrganizations({
      queries,
      libraries,
      applicationId,
      userId,
      organizationIds: undefined,
      treatAsCimdClient: false,
    });

    expect(validateUserConsentOrganizationMembership).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });
});
