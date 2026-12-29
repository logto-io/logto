import { defaultCimdConfig, type CimdConfig } from '@logto/schemas';
import { pickDefault } from '@logto/shared/esm';
import Sinon from 'sinon';

import { EnvSet } from '#src/env-set/index.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { MockTenant } from '#src/test-utils/tenant.js';
import { createRequester } from '#src/utils/test-utils.js';

const { jest } = import.meta;

const logtoConfigQueries = {
  getCimdConfig: jest.fn(async (): Promise<CimdConfig> => defaultCimdConfig),
  upsertCimdConfig: jest.fn(),
};

const settingRoutes = await pickDefault(import('./index.js'));

describe('CIMD config routes', () => {
  const tenantContext = new MockTenant(undefined, { logtoConfigs: logtoConfigQueries });

  const routeRequester = createRequester({
    authedRoutes: settingRoutes,
    tenantContext,
  });

  afterEach(() => {
    jest.clearAllMocks();
    Sinon.restore();
  });

  describe('GET /configs/cimd', () => {
    it('resolves a missing config row to the disabled state', async () => {
      const response = await routeRequester.get('/configs/cimd');

      expect(response.status).toEqual(200);
      expect(response.body).toEqual({ enabled: false });
    });

    it('returns the stored config', async () => {
      logtoConfigQueries.getCimdConfig.mockResolvedValueOnce({ enabled: true });

      const response = await routeRequester.get('/configs/cimd');

      expect(response.status).toEqual(200);
      expect(response.body).toEqual({ enabled: true });
    });
  });

  describe('PATCH /configs/cimd', () => {
    it('merges the patch onto the current config and upserts the whole object', async () => {
      const response = await routeRequester.patch('/configs/cimd').send({ enabled: true });

      expect(response.status).toEqual(200);
      expect(logtoConfigQueries.upsertCimdConfig).toHaveBeenCalledWith({ enabled: true });
      expect(response.body).toEqual({ enabled: true });
    });

    it('rejects enabling with 422 while the SSRF protection is disabled', async () => {
      Sinon.stub(EnvSet, 'values').value({
        ...EnvSet.values,
        isSsrfProtectionEnabled: false,
      });

      const response = await routeRequester.patch('/configs/cimd').send({ enabled: true });

      expect(response.status).toEqual(422);
      expect(logtoConfigQueries.upsertCimdConfig).not.toHaveBeenCalled();
    });

    it('rejects enabling with 422 while private addresses are allowlisted', async () => {
      Sinon.stub(EnvSet, 'values').value({
        ...EnvSet.values,
        ssrfAllowedAddresses: ['10.0.0.0/8'],
      });

      const response = await routeRequester.patch('/configs/cimd').send({ enabled: true });

      expect(response.status).toEqual(422);
      expect(logtoConfigQueries.upsertCimdConfig).not.toHaveBeenCalled();
    });

    it('allows disabling while the SSRF protection is disabled', async () => {
      Sinon.stub(EnvSet, 'values').value({
        ...EnvSet.values,
        isSsrfProtectionEnabled: false,
      });
      logtoConfigQueries.getCimdConfig.mockResolvedValueOnce({ enabled: true });

      const response = await routeRequester.patch('/configs/cimd').send({ enabled: false });

      expect(response.status).toEqual(200);
      expect(logtoConfigQueries.upsertCimdConfig).toHaveBeenCalledWith({ enabled: false });
    });
  });

  describe('PATCH /configs/cimd refreshTokenTtlInDays', () => {
    it('merges the TTL onto the current config', async () => {
      logtoConfigQueries.getCimdConfig.mockResolvedValueOnce({
        enabled: true,
        addConsentPromptForOfflineAccess: true,
      });

      const response = await routeRequester
        .patch('/configs/cimd')
        .send({ refreshTokenTtlInDays: 180 });

      expect(response.status).toEqual(200);
      expect(logtoConfigQueries.upsertCimdConfig).toHaveBeenCalledWith({
        enabled: true,
        addConsentPromptForOfflineAccess: true,
        refreshTokenTtlInDays: 180,
      });
    });

    it.each([0, 181, 1.5])('rejects %s days with 400', async (refreshTokenTtlInDays) => {
      const response = await routeRequester.patch('/configs/cimd').send({ refreshTokenTtlInDays });

      expect(response.status).toEqual(400);
      expect(logtoConfigQueries.upsertCimdConfig).not.toHaveBeenCalled();
    });
  });

  describe('PATCH /configs/cimd ignoreUnavailableUserScopes', () => {
    afterEach(() => {
      resetDevFeaturesEnabled();
    });

    it('merges the switch onto the current config', async () => {
      logtoConfigQueries.getCimdConfig.mockResolvedValueOnce({ enabled: true });

      const response = await routeRequester
        .patch('/configs/cimd')
        .send({ ignoreUnavailableUserScopes: true });

      expect(response.status).toEqual(200);
      expect(logtoConfigQueries.upsertCimdConfig).toHaveBeenCalledWith({
        enabled: true,
        ignoreUnavailableUserScopes: true,
      });
    });

    it('drops the switch while dev features are disabled', async () => {
      setDevFeaturesEnabled(false);
      logtoConfigQueries.getCimdConfig.mockResolvedValueOnce({ enabled: true });

      const response = await routeRequester
        .patch('/configs/cimd')
        .send({ ignoreUnavailableUserScopes: true });

      expect(response.status).toEqual(200);
      expect(logtoConfigQueries.upsertCimdConfig).toHaveBeenCalledWith({ enabled: true });
      expect(response.body).toEqual({ enabled: true });
    });
  });
});
