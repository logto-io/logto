import { type User } from '@logto/schemas';
import { generateStandardId } from '@logto/shared';
import { type Provider } from 'oidc-provider';

import { mockUser } from '#src/__mocks__/user.js';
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

  rejected?: { resources?: Record<string, string> };

  constructor() {
    super();
    this.id = generateStandardId();
    this.save = async () => grantSave(this.id);
    this.addOIDCScope = grantAddOIDCScope;
    this.addResourceScope = grantAddResourceScope;
  }
}

const existGrant = new Grant();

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
    // eslint-disable-next-line @silverhand/fp/no-mutation -- reset the shared Grant mock
    existGrant.rejected = undefined;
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

  describe('legacy Grant.rejected self-healing', () => {
    const interactionDetails = {
      ...baseInteractionDetails,
      grantId: 'exists',
    } as unknown as Interaction;

    const consentWithRejectedGrant = async () => {
      // eslint-disable-next-line @silverhand/fp/no-mutation -- seed the shared Grant mock
      existGrant.rejected = { resources: { resource1: 'read write' } };
      const rejectedAtSave: unknown[] = [];
      grantSave.mockImplementationOnce(async (id) => {
        // eslint-disable-next-line @silverhand/fp/no-mutating-methods -- capture state at save time
        rejectedAtSave.push(structuredClone(existGrant.rejected));
        return id;
      });

      await consent({
        ctx: context,
        provider: createMockProvider(jest.fn().mockResolvedValue(interactionDetails), Grant),
        envSet: mockEnvSet,
        queries,
        interactionDetails,
        resourceScopesToGrant: { resource1: ['read'] },
      });

      return rejectedAtSave[0];
    };

    it('clears granted scopes from Grant.rejected before saving', async () => {
      setDevFeaturesEnabled(true);

      await expect(consentWithRejectedGrant()).resolves.toEqual({
        resources: { resource1: 'write' },
      });
    });

    it('keeps Grant.rejected untouched when dev features are disabled', async () => {
      setDevFeaturesEnabled(false);

      await expect(consentWithRejectedGrant()).resolves.toEqual({
        resources: { resource1: 'read write' },
      });
    });
  });
});
