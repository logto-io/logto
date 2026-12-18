import { ReservedResource, ReservedScope, UserScope } from '@logto/core-kit';
import { defaultGrantTtlInDays, inSeconds, type Application } from '@logto/schemas';
import { type ParameterizedContext } from 'koa';
import { type Provider } from 'oidc-provider';

import { mockUser } from '#src/__mocks__/index.js';
import type { WithInteractionDetailsContext } from '#src/middleware/koa-interaction-details.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { createMockProvider } from '#src/test-utils/oidc-provider.js';
import { MockTenant } from '#src/test-utils/tenant.js';
import { createContextWithRouteParameters } from '#src/utils/test-utils.js';

import {
  apiResource,
  orgA,
  orgApiReadScope,
  orgReadScope,
  thirdPartyApp,
} from './index.test-utils.js';
import { submitIncrementalOrganizationConsent } from './organization-consent-submit.js';

const { jest } = import.meta;

type InteractionDetails = Awaited<ReturnType<Provider['interactionDetails']>>;

const setupSubmitTest = ({
  app = thirdPartyApp,
  grantId,
}: {
  app?: Application;
  grantId?: string;
} = {}) => {
  const scope = `${ReservedScope.OpenId} ${ReservedScope.OfflineAccess} ${UserScope.Organizations} ${orgReadScope.name} ${orgApiReadScope.name}`;
  const interactionDetails = {
    jti: 'interaction-jti',
    session: { accountId: mockUser.id, uid: 'session-uid' },
    params: {
      client_id: app.id,
      redirect_uri: 'https://client.example.com/callback',
      scope,
      resource: [ReservedResource.Organization, apiResource.indicator],
    },
    prompt: { name: 'consent', reasons: ['consent_required'], details: {} },
    ...(grantId ? { grantId } : {}),
  } as unknown as InteractionDetails;

  const provider = createMockProvider(jest.fn().mockResolvedValue(interactionDetails));
  const findApplicationById = jest.fn(async () => app);
  const tenant = new MockTenant(
    provider,
    {
      applications: { findApplicationById },
      users: { findUserById: jest.fn(async () => mockUser) },
    },
    undefined,
    {
      applications: {
        getApplicationUserConsentOrganizationScopes: jest.fn(async () => [orgReadScope]),
        getApplicationUserConsentOrganizationResourceScopes: jest.fn(async () => [
          {
            resource: apiResource,
            scopes: [orgApiReadScope],
          },
        ]),
      },
    }
  );

  jest.spyOn(tenant.queries.organizations.relations.users, 'exists').mockResolvedValue(true);
  jest
    .spyOn(tenant.queries.applications.userConsentOrganizations, 'upsertConsentedScopes')
    .mockResolvedValue();

  const ctx = {
    ...createContextWithRouteParameters(),
    interactionDetails,
  } as unknown as ParameterizedContext<unknown, WithInteractionDetailsContext>;

  return { ctx, provider, tenant, findApplicationById };
};

const getSavedGrantId = (provider: Provider): string => {
  const interactionResultMock = provider.interactionResult as unknown as jest.Mock;
  const resultPayload = interactionResultMock.mock.calls[0]?.[2] as
    | { consent?: { grantId?: string } }
    | undefined;
  const grantId = resultPayload?.consent?.grantId;

  if (!grantId) {
    throw new Error('Expected interactionResult to receive consent.grantId');
  }

  return grantId;
};

describe('submitIncrementalOrganizationConsent() grant TTL', () => {
  afterEach(() => {
    jest.clearAllMocks();
    resetDevFeaturesEnabled();
  });

  it('applies configured grantTtlInDays when creating a new grant', async () => {
    setDevFeaturesEnabled(true);
    const app: Application = {
      ...thirdPartyApp,
      customClientMetadata: { grantTtlInDays: 7 },
    };
    const { ctx, provider, tenant, findApplicationById } = setupSubmitTest({ app });

    await submitIncrementalOrganizationConsent({
      ctx,
      tenant,
      applicationId: app.id,
      userId: mockUser.id,
      organizationIds: [orgA.id],
      missingOIDCScope: [UserScope.Organizations],
      allMissingResourceScopes: {},
    });

    expect(findApplicationById).toHaveBeenCalledTimes(1);
    expect(findApplicationById).toHaveBeenCalledWith(app.id);

    const savedGrant = await provider.Grant.find(getSavedGrantId(provider));
    expect(savedGrant).toBeDefined();
    expect((savedGrant?.exp ?? 0) - (savedGrant?.iat ?? 0)).toBe(7 * inSeconds.oneDay);
  });

  it('falls back to defaultGrantTtlInDays when dev features are disabled', async () => {
    setDevFeaturesEnabled(false);
    const app: Application = {
      ...thirdPartyApp,
      customClientMetadata: { grantTtlInDays: 7 },
    };
    const { ctx, provider, tenant } = setupSubmitTest({ app });

    await submitIncrementalOrganizationConsent({
      ctx,
      tenant,
      applicationId: app.id,
      userId: mockUser.id,
      organizationIds: [orgA.id],
      missingOIDCScope: [UserScope.Organizations],
      allMissingResourceScopes: {},
    });

    const savedGrant = await provider.Grant.find(getSavedGrantId(provider));
    expect(savedGrant).toBeDefined();
    expect((savedGrant?.exp ?? 0) - (savedGrant?.iat ?? 0)).toBe(
      defaultGrantTtlInDays * inSeconds.oneDay
    );
  });

  it('preserves existing grant exp without querying applications', async () => {
    setDevFeaturesEnabled(true);
    const app: Application = {
      ...thirdPartyApp,
      customClientMetadata: { grantTtlInDays: 7 },
    };
    const { ctx, provider, tenant, findApplicationById } = setupSubmitTest({ app });

    const seededGrant = new provider.Grant({
      accountId: mockUser.id,
      clientId: app.id,
      expiresIn: 60 * inSeconds.oneDay,
    } as ConstructorParameters<typeof provider.Grant>[0]);
    const existingGrantId = await seededGrant.save();
    const persistedBefore = await provider.Grant.find(existingGrantId);
    const originalExp = persistedBefore?.exp;

    expect(originalExp).toBeDefined();

    ctx.interactionDetails.grantId = existingGrantId;

    await submitIncrementalOrganizationConsent({
      ctx,
      tenant,
      applicationId: app.id,
      userId: mockUser.id,
      organizationIds: [orgA.id],
      missingOIDCScope: [],
      allMissingResourceScopes: {},
    });

    expect(findApplicationById).not.toHaveBeenCalled();

    const updatedGrant = await provider.Grant.find(existingGrantId);
    expect(updatedGrant?.exp).toBe(originalExp);
  });
});
