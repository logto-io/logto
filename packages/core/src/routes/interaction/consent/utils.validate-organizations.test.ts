import { errors } from 'oidc-provider';

import type Libraries from '#src/tenants/Libraries.js';

import { validateConsentOrganizations } from './utils.js';

const { jest } = import.meta;

const createLibraries = () => {
  const validateUserConsentOrganizationMembership = jest.fn();

  return {
    libraries: {
      applications: { validateUserConsentOrganizationMembership },
    } as unknown as Libraries,
    validateUserConsentOrganizationMembership,
  };
};

describe('validateConsentOrganizations', () => {
  const userId = 'user-id';

  it('checks that the user belongs to every selected organization', async () => {
    const { libraries, validateUserConsentOrganizationMembership } = createLibraries();

    await validateConsentOrganizations({
      libraries,
      userId,
      organizationIds: ['org-1', 'org-2'],
      treatAsCimdClient: false,
    });

    expect(validateUserConsentOrganizationMembership).toHaveBeenCalledWith(userId, [
      'org-1',
      'org-2',
    ]);
  });

  it('accepts one organization for a CIMD client and rejects more', async () => {
    const { libraries, validateUserConsentOrganizationMembership } = createLibraries();

    await validateConsentOrganizations({
      libraries,
      userId,
      organizationIds: ['org-1'],
      treatAsCimdClient: true,
    });
    expect(validateUserConsentOrganizationMembership).toHaveBeenCalledWith(userId, ['org-1']);

    await expect(
      validateConsentOrganizations({
        libraries,
        userId,
        organizationIds: ['org-1', 'org-2'],
        treatAsCimdClient: true,
      })
    ).rejects.toThrow(errors.InvalidRequest);
  });

  it('is a no-op when organizationIds is empty or undefined', async () => {
    const { libraries, validateUserConsentOrganizationMembership } = createLibraries();

    await validateConsentOrganizations({
      libraries,
      userId,
      organizationIds: undefined,
      treatAsCimdClient: false,
    });
    await validateConsentOrganizations({
      libraries,
      userId,
      organizationIds: [],
      treatAsCimdClient: true,
    });

    expect(validateUserConsentOrganizationMembership).not.toHaveBeenCalled();
  });
});
