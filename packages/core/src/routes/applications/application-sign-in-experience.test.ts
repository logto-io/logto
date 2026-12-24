import { AgreeToTermsPolicy, type ApplicationSignInExperience } from '@logto/schemas';
import { pickDefault } from '@logto/shared/esm';

import { mockApplication } from '#src/__mocks__/index.js';
import { MockTenant } from '#src/test-utils/tenant.js';
import { createRequester } from '#src/utils/test-utils.js';

const { jest } = import.meta;

const mockApplicationSignInExperience: ApplicationSignInExperience = {
  tenantId: mockApplication.tenantId,
  applicationId: mockApplication.id,
  color: {},
  branding: {},
  customCss: null,
  termsOfUseUrl: null,
  privacyPolicyUrl: null,
  agreeToTermsPolicy: null,
  displayName: null,
};

const findApplicationById = jest.fn(async () => mockApplication);
const safeFindSignInExperienceByApplicationId = jest.fn();
const insert = jest.fn(async (data: Record<string, unknown>) => ({
  ...mockApplicationSignInExperience,
  ...data,
}));
const updateByApplicationId = jest.fn(
  async (_applicationId: string, data: Partial<ApplicationSignInExperience>) => ({
    ...mockApplicationSignInExperience,
    ...data,
  })
);

const tenantContext = new MockTenant(undefined, {
  applications: { findApplicationById },
  applicationSignInExperiences: {
    safeFindSignInExperienceByApplicationId,
    insert,
    updateByApplicationId,
  },
});

const applicationSignInExperienceRoutes = await pickDefault(
  import('./application-sign-in-experience.js')
);
const requester = createRequester({
  authedRoutes: applicationSignInExperienceRoutes,
  tenantContext,
});

const payload = {
  branding: { logoUrl: 'https://logto.dev/logo.png' },
  agreeToTermsPolicy: AgreeToTermsPolicy.Manual,
};

describe('application sign-in experience routes', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('saves agreeToTermsPolicy when updating a record', async () => {
    safeFindSignInExperienceByApplicationId.mockResolvedValueOnce(mockApplicationSignInExperience);

    const response = await requester
      .put(`/applications/${mockApplication.id}/sign-in-experience`)
      .send(payload);

    expect(response.status).toBe(200);
    expect(updateByApplicationId).toHaveBeenCalledWith(mockApplication.id, payload);
  });

  it('saves agreeToTermsPolicy when creating a record', async () => {
    safeFindSignInExperienceByApplicationId.mockResolvedValueOnce(null);

    const response = await requester
      .put(`/applications/${mockApplication.id}/sign-in-experience`)
      .send(payload);

    expect(response.status).toBe(201);
    expect(insert).toHaveBeenCalledWith({
      ...payload,
      applicationId: mockApplication.id,
    });
  });
});
