import { pickDefault } from '@logto/shared/esm';

import koaErrorHandler from '#src/middleware/koa-error-handler.js';
import koaI18next from '#src/middleware/koa-i18next.js';
import { MockTenant } from '#src/test-utils/tenant.js';
import { createRequester } from '#src/utils/test-utils.js';

const { jest } = import.meta;

const applicationUserConsentOrganizationRoutes = await pickDefault(
  import('./application.user-consent-organization.js')
);

describe('application user consent organization routes', () => {
  const applicationId = 'third-party-app-id';
  const userId = 'user-id';

  const setup = () => {
    const findUserById = jest.fn().mockResolvedValue({ id: userId });
    const validateThirdPartyApplicationById = jest.fn();
    const validateUserConsentOrganizationMembership = jest.fn();
    const getApplicationEnabledOrganizationConsentScopes = jest.fn().mockResolvedValue({
      resourceScopes: { 'https://api.example.com': ['read:project'] },
      organizationScopes: ['manage:member'],
    });

    const tenantContext = new MockTenant(undefined, { users: { findUserById } }, undefined, {
      applications: {
        validateThirdPartyApplicationById,
        validateUserConsentOrganizationMembership,
        getApplicationEnabledOrganizationConsentScopes,
      },
    });

    const replace = jest
      .spyOn(tenantContext.queries.applications.userConsentOrganizations, 'replace')
      .mockResolvedValue();

    const requester = createRequester({
      authedRoutes: applicationUserConsentOrganizationRoutes,
      middlewares: [koaI18next(), koaErrorHandler()],
      tenantContext,
    });

    return {
      requester,
      oidcModelInstances: tenantContext.queries.oidcModelInstances,
      replace,
      validateUserConsentOrganizationMembership,
      getApplicationEnabledOrganizationConsentScopes,
    };
  };

  it('DELETE reports a session cleanup error when only the session lookup fails', async () => {
    const { requester, oidcModelInstances } = setup();
    jest
      .spyOn(oidcModelInstances, 'findUserActiveSessionAuthorizations')
      .mockRejectedValueOnce(new Error('Session lookup failed'));

    const response = await requester
      .delete(`/applications/${applicationId}/users/${userId}/consent`)
      .expect(500);
    expect(response.body).toMatchObject({
      code: 'oidc.failed_to_cleanup_session_authorization',
      data: { details: { failedSteps: ['sessions'] } },
    });
  });

  it('PUT skips loading enabled scopes when organizationIds is empty', async () => {
    const {
      requester,
      replace,
      validateUserConsentOrganizationMembership,
      getApplicationEnabledOrganizationConsentScopes,
    } = setup();

    const response = await requester
      .put(`/applications/${applicationId}/users/${userId}/consent-organizations`)
      .send({ organizationIds: [] });

    expect(response.status).toBe(204);
    expect(validateUserConsentOrganizationMembership).toHaveBeenCalledWith(userId, []);
    expect(getApplicationEnabledOrganizationConsentScopes).not.toHaveBeenCalled();
    expect(replace).toHaveBeenCalledWith(applicationId, userId, [], {
      resourceScopes: {},
      organizationScopes: [],
    });
  });

  it('PUT loads enabled scopes and passes them to replace() when organizationIds is non-empty', async () => {
    const { requester, replace, getApplicationEnabledOrganizationConsentScopes } = setup();

    const response = await requester
      .put(`/applications/${applicationId}/users/${userId}/consent-organizations`)
      .send({ organizationIds: ['org-1', 'org-2'] });

    expect(response.status).toBe(204);
    expect(getApplicationEnabledOrganizationConsentScopes).toHaveBeenCalledWith(applicationId);
    expect(replace).toHaveBeenCalledWith(applicationId, userId, ['org-1', 'org-2'], {
      resourceScopes: { 'https://api.example.com': ['read:project'] },
      organizationScopes: ['manage:member'],
    });
  });
});
