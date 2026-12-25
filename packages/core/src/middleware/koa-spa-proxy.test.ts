import path from 'node:path';

import { pickDefault, createMockUtils } from '@logto/shared/esm';
import Sinon from 'sinon';

import { EnvSet, UserApps } from '#src/env-set/index.js';
import { createContextWithRouteParameters } from '#src/utils/test-utils.js';

const { jest } = import.meta;

const { mockEsmDefault } = createMockUtils(jest);

const mockProxyMiddleware = jest.fn();
const mockStaticMiddleware = jest.fn();
const mockCustomUiAssetsMiddleware = jest.fn();
const mountedApps = Object.values(UserApps);
const mockStaticMiddlewareFactory = jest.fn(() => mockStaticMiddleware);

mockEsmDefault('node:fs/promises', () => ({
  readdir: jest.fn().mockResolvedValue(['sign-in']),
}));

mockEsmDefault('koa-proxies', () => jest.fn(() => mockProxyMiddleware));
mockEsmDefault('#src/middleware/koa-serve-static.js', () => mockStaticMiddlewareFactory);
mockEsmDefault('#src/middleware/koa-serve-custom-ui-assets.js', () =>
  jest.fn(() => mockCustomUiAssetsMiddleware)
);

const mockFindDefaultSignInExperience = jest.fn().mockResolvedValue({ customUiAssets: null });
const { MockQueries } = await import('#src/test-utils/tenant.js');
const queries = new MockQueries({
  signInExperiences: {
    findDefaultSignInExperience: mockFindDefaultSignInExperience,
  },
});

const spaOptions = { mountedApps, queries, tenantId: 'default' };
const koaSpaProxy = await pickDefault(import('./koa-spa-proxy.js'));

describe('koaSpaProxy middleware', () => {
  const envBackup = process.env;

  beforeEach(() => {
    process.env = { ...envBackup };
  });

  afterEach(() => {
    jest.clearAllMocks();
    jest.resetModules();
  });

  const next = jest.fn();

  for (const app of Object.values(mountedApps)) {
    // eslint-disable-next-line @typescript-eslint/no-loop-func
    it(`${app} path should not call dev proxy`, async () => {
      const ctx = createContextWithRouteParameters({
        url: `/${app}/foo`,
      });

      await koaSpaProxy(spaOptions)(ctx, next);

      expect(mockProxyMiddleware).not.toBeCalled();
    });
  }

  it.each([UserApps.DemoApp, UserApps.DeviceDemoApp])(
    'checks the current setting before serving the %s page or its assets',
    async (packagePath) => {
      const getRowsByKeys = jest
        .fn()
        .mockResolvedValueOnce({ rows: [{ value: { enabled: false } }] })
        .mockResolvedValueOnce({ rows: [{ value: { enabled: false } }] })
        .mockResolvedValueOnce({ rows: [{ value: { enabled: true } }] });
      const proxy = koaSpaProxy({
        ...spaOptions,
        packagePath,
        prefix: packagePath,
        queries: new MockQueries({
          logtoConfigs: { getRowsByKeys },
          signInExperiences: { findDefaultSignInExperience: mockFindDefaultSignInExperience },
        }),
      });
      const page = createContextWithRouteParameters({ url: '/' });
      const asset = createContextWithRouteParameters({ url: '/assets/index.js' });
      await proxy(page, next);
      await proxy(asset, next);
      expect(page.status).toBe(404);
      expect(page.response.get('Cache-Control')).toBe('no-store');
      expect(asset.status).toBe(404);
      expect(asset.response.get('Cache-Control')).toBe('no-store');
      expect(mockProxyMiddleware).not.toHaveBeenCalled();
      expect(next).not.toHaveBeenCalled();

      await proxy(createContextWithRouteParameters(), next);
      expect(mockProxyMiddleware).toHaveBeenCalledTimes(1);
      expect(mockFindDefaultSignInExperience).not.toHaveBeenCalled();
    }
  );

  it('dev env should call dev proxy for SPA paths', async () => {
    const ctx = createContextWithRouteParameters();
    await koaSpaProxy(spaOptions)(ctx, next);
    expect(mockProxyMiddleware).toBeCalled();
  });

  it('production env should overwrite the request path to root if no target ui file are detected', async () => {
    const stub = Sinon.stub(EnvSet, 'values').value({
      ...EnvSet.values,
      isProduction: true,
    });

    const ctx = createContextWithRouteParameters({
      url: '/foo',
    });

    await koaSpaProxy(spaOptions)(ctx, next);

    expect(mockStaticMiddleware).toBeCalled();
    expect(ctx.request.path).toEqual('/');
    stub.restore();
  });

  it('production env should call the proxy middleware if path does not hit the ui file directory', async () => {
    const stub = Sinon.stub(EnvSet, 'values').value({
      ...EnvSet.values,
      isProduction: true,
    });

    const ctx = createContextWithRouteParameters({
      url: '/sign-in',
    });

    await koaSpaProxy(spaOptions)(ctx, next);

    const packagePath = 'experience';
    const distributionPath = path.join('node_modules/@logto', packagePath, 'dist');

    expect(mockStaticMiddlewareFactory).toBeCalledWith(distributionPath);
    stub.restore();
  });

  it('should serve custom UI assets if user uploaded them', async () => {
    const stub = Sinon.stub(EnvSet, 'values').value({
      ...EnvSet.values,
    });

    const customUiAssets = { id: 'custom-ui-assets', createdAt: Date.now() };
    mockFindDefaultSignInExperience.mockResolvedValue({ customUiAssets });

    const ctx = createContextWithRouteParameters({
      url: '/sign-in',
    });

    await koaSpaProxy(spaOptions)(ctx, next);
    expect(mockCustomUiAssetsMiddleware).toBeCalled();
    expect(mockStaticMiddleware).not.toBeCalled();
    expect(mockProxyMiddleware).not.toBeCalled();
    stub.restore();
  });
});
