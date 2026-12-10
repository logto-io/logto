import {
  ApplicationType,
  ConnectorType,
  ManagementApiScope,
  PredefinedScope,
} from '@logto/schemas';

import {
  mockApplication,
  mockConnector,
  mockLogtoConnector,
  mockMetadata,
} from '#src/__mocks__/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { MockTenant } from '#src/test-utils/tenant.js';
import { createRequester } from '#src/utils/test-utils.js';

import routes from './application-provider-token-grant.js';

const { jest } = import.meta;
const collection = '/applications/worker/provider-token-grants';
const member = collection + '/connector';
const setup = (scope: string = PredefinedScope.All) => {
  const findApplicationById = jest.fn(async () => ({
    ...mockApplication,
    type: ApplicationType.MachineToMachine,
    isThirdParty: false,
  }));
  const connector = {
    ...mockLogtoConnector,
    dbEntry: mockConnector,
    metadata: { ...mockMetadata, isTokenStorageSupported: true },
    type: ConnectorType.Social as const,
  };
  const getLogtoConnectorById = jest.fn(async () => connector);
  const list = jest.fn(async () => [{ connectorId: 'connector' }]);
  const grant = jest.fn();
  const revoke = jest.fn();
  const insertLog = jest.fn();
  const tenant = new MockTenant(
    undefined,
    {
      applications: { findApplicationById },
      applicationProviderTokenGrants: { list, grant, revoke },
      logs: { insertLog },
    },
    { getLogtoConnectorById }
  );
  const request = createRequester({
    tenantContext: tenant,
    authedRoutes: [
      (router) => {
        router.use(async (ctx, next) => {
          ctx.auth = { type: 'app', id: 'operator', scopes: new Set([scope]) };
          return next();
        });
      },
      routes,
    ],
  });
  return {
    request,
    findApplicationById,
    getLogtoConnectorById,
    connector,
    list,
    grant,
    revoke,
    insertLog,
  };
};

afterEach(resetDevFeaturesEnabled);

it('lists grants with read:applications but requires all to change them', async () => {
  const { request, list, grant, revoke } = setup(ManagementApiScope.ReadApplications);
  await request.get(collection).expect(200, [{ connectorId: 'connector' }]);
  expect(list).toHaveBeenCalledWith('worker');
  await request.put(member).expect(403);
  await request.delete(member).expect(403);
  expect(grant).not.toHaveBeenCalled();
  expect(revoke).not.toHaveBeenCalled();
});

it.each([
  { type: ApplicationType.Traditional, isThirdParty: false },
  { type: ApplicationType.MachineToMachine, isThirdParty: true },
])('rejects ineligible apps ($type, third party = $isThirdParty)', async (app) => {
  const { request, findApplicationById, getLogtoConnectorById, list, revoke } = setup();
  findApplicationById.mockResolvedValue({ ...mockApplication, ...app });
  await request.get(collection).expect(422);
  await request.put(member).expect(422);
  await request.delete(member).expect(422);
  expect(getLogtoConnectorById).not.toHaveBeenCalled();
  expect(list).not.toHaveBeenCalled();
  expect(revoke).not.toHaveBeenCalled();
});

it('requires an existing social connector that supports token storage', async () => {
  const { request, connector, getLogtoConnectorById, grant } = setup();
  getLogtoConnectorById.mockRejectedValueOnce(
    new RequestError({ code: 'entity.not_found', status: 404 })
  );
  await request.put(member).expect(404);
  getLogtoConnectorById.mockResolvedValueOnce({
    ...connector,
    metadata: { ...connector.metadata, isTokenStorageSupported: false },
  });
  await request.put(member).expect(422);
  expect(grant).not.toHaveBeenCalled();
});

it('audits grant and revocation and can revoke without loading the connector', async () => {
  const { request, getLogtoConnectorById, grant, revoke, insertLog } = setup();
  await request.put(member).expect(204);
  await request.delete(member).expect(204);
  expect(grant).toHaveBeenCalledWith('worker', 'connector');
  expect(revoke).toHaveBeenCalledWith('worker', 'connector');
  expect(getLogtoConnectorById).toHaveBeenCalledTimes(1);
  expect(insertLog.mock.calls.map(([entry]) => entry)).toMatchObject(
    ['ProviderToken.Grant', 'ProviderToken.Revoke'].map((key) => ({
      key,
      payload: { actorId: 'operator', applicationId: 'worker', connectorId: 'connector' },
    }))
  );
});

it('does not mount grant administration when dev features are off', async () => {
  setDevFeaturesEnabled(false);
  const { request } = setup();
  await request.get(collection).expect(404);
  await request.put(member).expect(404);
  await request.delete(member).expect(404);
});
