import { errors } from 'oidc-provider';

import type Libraries from '#src/tenants/Libraries.js';

import { validateUserConsentOrganizations } from './utils.js';

const { jest } = import.meta;

const createValidateOrganizationsDeps = () => {
  const validateUserConsentOrganizationMembership = jest.fn();

  return {
    libraries: {
      applications: {
        validateUserConsentOrganizationMembership,
      },
    } as unknown as Libraries,
    validateUserConsentOrganizationMembership,
  };
};

describe('validateUserConsentOrganizations', () => {
  const userId = 'user-id';

  it('validates membership for CIMD clients and rejects multiple organizations', async () => {
    const { libraries, validateUserConsentOrganizationMembership } =
      createValidateOrganizationsDeps();

    await validateUserConsentOrganizations({
      libraries,
      userId,
      organizationIds: ['org-1'],
      treatAsCimdClient: true,
    });

    expect(validateUserConsentOrganizationMembership).toHaveBeenCalledWith(userId, ['org-1']);

    await expect(
      validateUserConsentOrganizations({
        libraries,
        userId,
        organizationIds: ['org-1', 'org-2'],
        treatAsCimdClient: true,
      })
    ).rejects.toThrow(errors.InvalidRequest);
  });

  it('validates membership for non-CIMD callers without touching org consent tables', async () => {
    const { libraries, validateUserConsentOrganizationMembership } =
      createValidateOrganizationsDeps();

    await validateUserConsentOrganizations({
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

  it('is a no-op when organizationIds is empty or undefined', async () => {
    const { libraries, validateUserConsentOrganizationMembership } =
      createValidateOrganizationsDeps();

    await validateUserConsentOrganizations({
      libraries,
      userId,
      organizationIds: undefined,
      treatAsCimdClient: false,
    });

    expect(validateUserConsentOrganizationMembership).not.toHaveBeenCalled();
  });
});
