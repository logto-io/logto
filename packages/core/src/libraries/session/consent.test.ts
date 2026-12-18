import {
  accountCenterApplicationId,
  defaultGrantTtlInDays,
  demoAppApplicationId,
  deviceDemoAppApplicationId,
  inSeconds,
  type Application,
  type User,
} from '@logto/schemas';
import { generateStandardId } from '@logto/shared';
import { type Provider } from 'oidc-provider';
import Sinon from 'sinon';

import { mockApplication, mockUser } from '#src/__mocks__/index.js';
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
const grantConstructor = jest.fn();

class Grant extends GrantMock {
  static async find(id: string) {
    return id === 'exists' ? existGrant : undefined;
  }

  id: string;

  accountId?: string;

  rejected?: { resources?: Record<string, string> };

  constructor(payload?: unknown) {
    super();
    grantConstructor(payload);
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

const findApplicationById = jest.fn(async (): Promise<Application> => mockApplication);

const insertGrantOrganization = jest.fn();
const findGrantOrganizationIds = jest.fn(async () => ['org_id']);
const insertGrantClientSnapshot = jest.fn();

const queries: Queries = {
  // @ts-expect-error -- partial mock of the application queries
  applications: {
    findApplicationById,
  },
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

const baseInteractionDetails = {
  session: { accountId: mockUser.id },
  params: { client_id: 'clientId' },
  prompt: { details: {} },
} as unknown as Interaction;

const runConsent = async ({
  provider,
  interactionDetails = baseInteractionDetails,
  envSet = mockEnvSet,
  missingOIDCScopes,
}: {
  provider: Provider;
  interactionDetails?: Interaction;
  envSet?: EnvSet;
  missingOIDCScopes?: string[];
}) => consent({ ctx: context, provider, envSet, queries, interactionDetails, missingOIDCScopes });

describe('consent', () => {
  afterEach(() => {
    Sinon.restore();
    jest.clearAllMocks();
    resetDevFeaturesEnabled();
    // eslint-disable-next-line @silverhand/fp/no-mutation -- reset the shared Grant mock
    existGrant.rejected = undefined;
  });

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

  describe('per-application grant TTL', () => {
    it('looks up registered app and applies configured expiresIn on new grant', async () => {
      setDevFeaturesEnabled(true);
      findApplicationById.mockResolvedValueOnce({
        ...mockApplication,
        customClientMetadata: { grantTtlInDays: 30 },
      });
      const findClient = jest.fn();
      const provider = createMockProvider(
        jest.fn().mockResolvedValue(baseInteractionDetails),
        Grant,
        { find: findClient }
      );

      await runConsent({ provider });

      expect(findApplicationById).toHaveBeenCalledTimes(1);
      expect(findApplicationById).toHaveBeenCalledWith('clientId');
      expect(findClient).not.toHaveBeenCalled();
      expect(grantConstructor).toHaveBeenCalledWith({
        accountId: mockUser.id,
        clientId: 'clientId',
        expiresIn: 30 * inSeconds.oneDay,
      });
    });

    it('falls back to 180-day default when grantTtlInDays is unset', async () => {
      setDevFeaturesEnabled(true);
      findApplicationById.mockResolvedValueOnce({ ...mockApplication, customClientMetadata: {} });
      const provider = createMockProvider(
        jest.fn().mockResolvedValue(baseInteractionDetails),
        Grant
      );

      await runConsent({ provider });

      expect(grantConstructor).toHaveBeenCalledWith({
        accountId: mockUser.id,
        clientId: 'clientId',
        expiresIn: defaultGrantTtlInDays * inSeconds.oneDay,
      });
    });

    it('falls back to 180-day default when dev features are disabled', async () => {
      setDevFeaturesEnabled(false);
      findApplicationById.mockResolvedValueOnce({
        ...mockApplication,
        customClientMetadata: { grantTtlInDays: 30 },
      });
      const provider = createMockProvider(
        jest.fn().mockResolvedValue(baseInteractionDetails),
        Grant
      );

      await runConsent({ provider });

      expect(grantConstructor).toHaveBeenCalledWith({
        accountId: mockUser.id,
        clientId: 'clientId',
        expiresIn: defaultGrantTtlInDays * inSeconds.oneDay,
      });
    });

    it('preserves existing grant exp without querying applications', async () => {
      setDevFeaturesEnabled(true);
      findApplicationById.mockResolvedValueOnce({
        ...mockApplication,
        customClientMetadata: { grantTtlInDays: 7 },
      });
      const provider = createMockProvider();
      const seededGrant = new provider.Grant({
        accountId: mockUser.id,
        clientId: 'clientId',
        expiresIn: 45 * inSeconds.oneDay,
      } as ConstructorParameters<typeof provider.Grant>[0]);
      const existingGrantId = await seededGrant.save();
      const persistedBefore = await provider.Grant.find(existingGrantId);
      const originalExp = persistedBefore?.exp;

      expect(originalExp).toBeDefined();

      await runConsent({
        provider,
        interactionDetails: {
          ...baseInteractionDetails,
          grantId: existingGrantId,
        } as unknown as Interaction,
        missingOIDCScopes: ['profile'],
      });

      expect(findApplicationById).not.toHaveBeenCalled();

      const persistedAfter = await provider.Grant.find(existingGrantId);
      expect(persistedAfter?.exp).toBe(originalExp);
    });

    it.each([demoAppApplicationId, accountCenterApplicationId, deviceDemoAppApplicationId])(
      'skips applications lookup and Client.find for built-in app %s',
      async (builtInAppId) => {
        setDevFeaturesEnabled(true);
        const findClient = jest.fn();
        const interactionDetails = {
          ...baseInteractionDetails,
          params: { client_id: builtInAppId },
        } as unknown as Interaction;
        const provider = createMockProvider(
          jest.fn().mockResolvedValue(interactionDetails),
          Grant,
          { find: findClient }
        );

        await runConsent({ provider, interactionDetails });

        expect(findApplicationById).not.toHaveBeenCalled();
        expect(findClient).not.toHaveBeenCalled();
        expect(grantConstructor).toHaveBeenCalledWith({
          accountId: mockUser.id,
          clientId: builtInAppId,
        });
      }
    );

    it('skips applications lookup and omits expiresIn for CIMD clients', async () => {
      const cimdClientId = 'https://client.example.com/metadata.json';
      // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- minimal env-set stub scoped to the field the gate reads
      const cimdEnvSet = { oidc: { cimdEnabled: true } } as EnvSet;
      Sinon.stub(EnvSet, 'values').value({
        ...EnvSet.values,
        isDevFeaturesEnabled: true,
        isSsrfProtectionEnabled: true,
      });

      const findClient = jest.fn(async () => ({ clientName: 'Example App' }));
      const interactionDetails = {
        ...baseInteractionDetails,
        params: { client_id: cimdClientId },
      } as unknown as Interaction;
      const provider = createMockProvider(jest.fn().mockResolvedValue(interactionDetails), Grant, {
        find: findClient,
      });

      await runConsent({ provider, interactionDetails, envSet: cimdEnvSet });

      expect(findApplicationById).not.toHaveBeenCalled();
      // `Client.find` is called once only to snapshot the CIMD display metadata, never for Grant TTL.
      expect(findClient).toHaveBeenCalledTimes(1);
      expect(grantConstructor).toHaveBeenCalledWith({
        accountId: mockUser.id,
        clientId: cimdClientId,
      });
    });
  });
});
