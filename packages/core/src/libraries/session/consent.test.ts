import { defaultTenantId, type User } from '@logto/schemas';
import { generateStandardId } from '@logto/shared';
import { type Provider } from 'oidc-provider';

import { mockUser } from '#src/__mocks__/user.js';
import { EnvSet } from '#src/env-set/index.js';
import { markAppLevelAccessControlChecked } from '#src/oidc/application-access-control.js';
import type Queries from '#src/tenants/Queries.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { mockEnvSet } from '#src/test-utils/env-set.js';
import { GrantMock, createMockProvider } from '#src/test-utils/oidc-provider.js';
import { createContextWithRouteParameters } from '#src/utils/test-utils.js';

import { consent } from './index.js';

const { jest } = import.meta;

const grantSave = jest.fn(async (id: string) => id);
const grantAddOIDCScope = jest.fn();
const grantAddResourceScope = jest.fn();

class Grant extends GrantMock {
  static async find(id: string) {
    return id === 'exists' ? existGrant : undefined;
  }

  id: string;

  accountId?: string;

  rejected?: {
    openid?: { scope?: string; claims?: string[] };
    resources?: Record<string, string>;
  };

  constructor(rejected?: Grant['rejected']) {
    super();
    this.id = generateStandardId();
    this.rejected = rejected;
    this.save = async () => grantSave(this.id);
    this.addOIDCScope = grantAddOIDCScope;
    this.addResourceScope = grantAddResourceScope;
  }
}

const existGrant = new Grant();
const setExistGrantRejected = (rejected: Grant['rejected']) => {
  Reflect.set(existGrant, 'rejected', rejected);
};

const userQueries = {
  findUserById: jest.fn(async (): Promise<User> => mockUser),
  updateUserById: jest.fn(async (..._args: unknown[]) => ({ id: 'id' })),
};

const insertGrantOrganization = jest.fn();
const findGrantOrganizationIds = jest.fn(async () => ['org_id']);
const insertGrantClientSnapshot = jest.fn();

const queries: Queries = {
  // @ts-expect-error -- partial mock of the user queries
  users: userQueries,
  // @ts-expect-error -- partial mock of the cimd queries
  cimd: {
    grantOrganizations: {
      insert: insertGrantOrganization,
      findOrganizationIds: findGrantOrganizationIds,
      exists: jest.fn(),
    },
    grantClientSnapshots: {
      insert: insertGrantClientSnapshot,
    },
  },
};
const context = createContextWithRouteParameters();

type Interaction = Awaited<ReturnType<Provider['interactionDetails']>>;

describe('consent', () => {
  afterEach(() => {
    jest.clearAllMocks();
    resetDevFeaturesEnabled();
    Reflect.deleteProperty(existGrant, 'rejected');
  });

  const baseInteractionDetails = {
    session: { accountId: mockUser.id },
    params: { client_id: 'clientId' },
    prompt: { details: {} },
  } as unknown as Interaction;

  it('should update with new grantId if not exist', async () => {
    const provider = createMockProvider(jest.fn().mockResolvedValue(baseInteractionDetails), Grant);
    await consent({
      ctx: context,
      provider,
      envSet: mockEnvSet,
      queries,
      interactionDetails: baseInteractionDetails,
    });

    expect(grantSave).toHaveBeenCalled();

    expect(provider.interactionResult).toHaveBeenCalledWith(
      context.req,
      context.res,
      {
        ...baseInteractionDetails.result,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        consent: { grantId: expect.any(String) },
      },
      {
        mergeWithLastSubmission: true,
      }
    );
  });

  it('should update with existing grantId if exist', async () => {
    const interactionDetails = {
      ...baseInteractionDetails,
      grantId: 'exists',
    } as unknown as Interaction;

    const provider = createMockProvider(jest.fn().mockResolvedValue(interactionDetails), Grant);

    await consent({
      ctx: context,
      provider,
      envSet: mockEnvSet,
      queries,
      interactionDetails,
    });

    expect(grantSave).toHaveBeenCalled();

    expect(provider.interactionResult).toHaveBeenCalledWith(
      context.req,
      context.res,
      {
        ...baseInteractionDetails.result,
        consent: { grantId: existGrant.id },
      },
      {
        mergeWithLastSubmission: true,
      }
    );
  });

  it('should mark app-level access control checked when configured', async () => {
    const provider = createMockProvider(jest.fn().mockResolvedValue(baseInteractionDetails), Grant);
    await consent({
      ctx: context,
      provider,
      envSet: mockEnvSet,
      queries,
      interactionDetails: baseInteractionDetails,
      markAppLevelAccessControlChecked: true,
    });

    expect(provider.interactionResult).toHaveBeenCalledWith(
      context.req,
      context.res,
      {
        ...baseInteractionDetails.result,
        ...markAppLevelAccessControlChecked(
          {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
            consent: { grantId: expect.any(String) },
          },
          'clientId',
          mockUser.id
        ),
      },
      {
        mergeWithLastSubmission: true,
      }
    );
  });

  it('should save first consented app id', async () => {
    userQueries.findUserById.mockImplementationOnce(async () => ({
      ...mockUser,
      applicationId: null,
    }));

    const provider = createMockProvider(jest.fn().mockResolvedValue(baseInteractionDetails), Grant);
    await consent({
      ctx: context,
      provider,
      envSet: mockEnvSet,
      queries,
      interactionDetails: baseInteractionDetails,
    });

    expect(userQueries.updateUserById).toHaveBeenCalledWith(mockUser.id, {
      applicationId: baseInteractionDetails.params.client_id,
    });
  });

  it('should write neither the client snapshot nor an organization row for a registered client', async () => {
    const provider = createMockProvider(jest.fn().mockResolvedValue(baseInteractionDetails), Grant);
    await consent({
      ctx: context,
      provider,
      envSet: mockEnvSet,
      queries,
      interactionDetails: baseInteractionDetails,
    });

    expect(insertGrantClientSnapshot).not.toHaveBeenCalled();
    expect(insertGrantOrganization).not.toHaveBeenCalled();
  });

  it('should grant missing scopes', async () => {
    const provider = createMockProvider(jest.fn().mockResolvedValue(baseInteractionDetails), Grant);
    await consent({
      ctx: context,
      provider,
      envSet: mockEnvSet,
      queries,
      interactionDetails: baseInteractionDetails,
      missingOIDCScopes: ['openid', 'profile'],
      resourceScopesToGrant: {
        resource1: ['resource1_scope1', 'resource1_scope2'],
        resource2: ['resource2_scope1'],
      },
    });

    expect(grantAddOIDCScope).toHaveBeenCalledWith('openid profile');
    expect(grantAddResourceScope).toHaveBeenCalledWith(
      'resource1',
      'resource1_scope1 resource1_scope2'
    );
    expect(grantAddResourceScope).toHaveBeenCalledWith('resource2', 'resource2_scope1');
  });

  it('clears confirmed scopes from legacy grant.rejected before save for registered apps when clearLegacyRejectedScopes is enabled', async () => {
    setDevFeaturesEnabled(true);
    setExistGrantRejected({
      openid: { scope: 'profile' },
      resources: {
        resource1: 'scope1 scope2',
        resource2: 'scope3',
      },
    });
    const interactionDetails = {
      ...baseInteractionDetails,
      grantId: 'exists',
    } as unknown as Interaction;
    const provider = createMockProvider(jest.fn().mockResolvedValue(interactionDetails), Grant);

    await consent({
      ctx: context,
      provider,
      envSet: mockEnvSet,
      queries,
      interactionDetails,
      missingOIDCScopes: ['profile'],
      resourceScopesToGrant: {
        resource1: ['scope1', 'scope2'],
        resource2: ['scope3'],
      },
      clearLegacyRejectedScopes: true,
    });

    expect(existGrant.rejected).toBeUndefined();
    expect(grantSave).toHaveBeenCalled();
  });

  it('does not mutate grant.rejected when clearLegacyRejectedScopes is false, dev features are disabled, or client is CIMD', async () => {
    const initialRejected = {
      resources: { resource1: 'scope1' },
    };
    const interactionDetails = {
      ...baseInteractionDetails,
      grantId: 'exists',
    } as unknown as Interaction;
    const provider = createMockProvider(jest.fn().mockResolvedValue(interactionDetails), Grant);

    // Flag on, clearLegacyRejectedScopes omitted.
    setDevFeaturesEnabled(true);
    setExistGrantRejected({ resources: { ...initialRejected.resources } });
    await consent({
      ctx: context,
      provider,
      envSet: mockEnvSet,
      queries,
      interactionDetails,
      resourceScopesToGrant: { resource1: ['scope1'] },
    });
    expect(existGrant.rejected).toEqual(initialRejected);

    // Flag off, clearLegacyRejectedScopes true.
    setDevFeaturesEnabled(false);
    setExistGrantRejected({ resources: { ...initialRejected.resources } });
    await consent({
      ctx: context,
      provider,
      envSet: mockEnvSet,
      queries,
      interactionDetails,
      resourceScopesToGrant: { resource1: ['scope1'] },
      clearLegacyRejectedScopes: true,
    });
    expect(existGrant.rejected).toEqual(initialRejected);

    // CIMD client, flag on, clearLegacyRejectedScopes true.
    class MockCimdEnvSet extends EnvSet {
      override get oidc(): EnvSet['oidc'] {
        return { ...mockEnvSet.oidc, cimdEnabled: true };
      }
    }
    setDevFeaturesEnabled(true);
    setExistGrantRejected({ resources: { ...initialRejected.resources } });
    const cimdDetails = {
      ...baseInteractionDetails,
      grantId: 'exists',
      params: { client_id: 'https://client.example.com/client-metadata.json' },
    } as unknown as Interaction;
    const cimdProvider = createMockProvider(jest.fn().mockResolvedValue(cimdDetails), Grant, {
      find: jest.fn().mockResolvedValue({ clientName: 'CIMD Client', logoUri: undefined }),
    });
    await consent({
      ctx: context,
      provider: cimdProvider,
      envSet: new MockCimdEnvSet(defaultTenantId, EnvSet.values.dbUrl),
      queries,
      interactionDetails: cimdDetails,
      resourceScopesToGrant: { resource1: ['scope1'] },
      clearLegacyRejectedScopes: true,
    });
    expect(existGrant.rejected).toEqual(initialRejected);
  });
});
