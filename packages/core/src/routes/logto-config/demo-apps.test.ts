import { LogtoTenantConfigKey, TenantTag } from '@logto/schemas';
import Sinon from 'sinon';

import { EnvSet } from '#src/env-set/index.js';
import { MockTenant } from '#src/test-utils/tenant.js';
import { createRequester } from '#src/utils/test-utils.js';

import settingRoutes from './index.js';

const { jest } = import.meta;
const path = '/configs/demo-apps';

describe('built-in demo app settings', () => {
  const getRowsByKeys = jest.fn().mockResolvedValue({ rows: [] });
  const upsertDemoAppsConfig = jest.fn();
  const findTenantMetadataById = jest.fn();
  const tenantContext = new MockTenant(undefined, {
    logtoConfigs: { getRowsByKeys, upsertDemoAppsConfig },
    tenants: { findTenantMetadataById },
  });
  const createClient = () => createRequester({ authedRoutes: settingRoutes, tenantContext });

  afterEach(() => {
    jest.clearAllMocks();
    Sinon.restore();
  });

  it.each([
    [TenantTag.Development, true],
    [TenantTag.Production, false],
  ] as const)('defaults new %s tenants to enabled=%s', async (tag, enabled) => {
    Sinon.stub(EnvSet, 'values').value({ ...EnvSet.values, isCloud: true });
    findTenantMetadataById.mockResolvedValueOnce({ tag });

    const response = await createClient().get(path);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ enabled });
    expect(getRowsByKeys).toHaveBeenCalledWith([LogtoTenantConfigKey.DemoApps]);
    expect(findTenantMetadataById).toHaveBeenCalledWith(tenantContext.id);
  });

  it('keeps demos enabled by default on self-hosted tenants', async () => {
    const response = await createClient().get(path);
    expect(response.body).toEqual({ enabled: true });
    expect(findTenantMetadataById).not.toHaveBeenCalled();
  });

  it.each([false, true])('persists and reads the explicit value %s', async (enabled) => {
    const config = { enabled };
    const client = createClient();
    const response = await client.put(path).send(config);
    expect(response.status).toBe(200);
    expect(response.body).toEqual(config);
    expect(upsertDemoAppsConfig).toHaveBeenCalledWith(config);

    getRowsByKeys.mockResolvedValueOnce({ rows: [{ value: config }] });
    const saved = await client.get(path);
    expect(saved.body).toEqual(config);
    expect(findTenantMetadataById).not.toHaveBeenCalled();
  });

  it.each([{}, { enabled: 'false' }])('rejects %j', async (body) => {
    const response = await createClient().put(path).send(body);
    expect(response.status).toBe(400);
    expect(upsertDemoAppsConfig).not.toHaveBeenCalled();
  });

  it('applies the production default on conversion unless the tenant saved a preference', async () => {
    Sinon.stub(EnvSet, 'values').value({
      ...EnvSet.values,
      isCloud: true,
      isDevFeaturesEnabled: false,
    });
    const client = createClient();
    findTenantMetadataById
      .mockResolvedValueOnce({ tag: TenantTag.Development })
      .mockResolvedValueOnce({ tag: TenantTag.Production });

    const development = await client.get(path);
    expect(development.body).toEqual({ enabled: true });
    const production = await client.get(path);
    expect(production.body).toEqual({ enabled: false });

    const config = { enabled: true };
    const update = await client.put(path).send(config);
    expect(update.status).toBe(200);
    getRowsByKeys.mockResolvedValueOnce({ rows: [{ value: config }] });
    const saved = await client.get(path);
    expect(saved.body).toEqual(config);
    expect(findTenantMetadataById).toHaveBeenCalledTimes(2);
  });
});
