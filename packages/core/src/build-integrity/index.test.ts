import { BuildIntegrityStatus } from '@logto/schemas';
import { createMockUtils, pickDefault } from '@logto/shared/esm';

import { EnvSet } from '#src/env-set/index.js';

const { jest } = import.meta;
const { mockEsm } = createMockUtils(jest);

const verifyBuildIntegrity = jest.fn(async () => BuildIntegrityStatus.Official);
mockEsm('./verify.js', () => ({ verifyBuildIntegrity }));

const BuildIntegrityChecker = await pickDefault(import('./index.js'));

const createDeferred = <T>() => {
  const holder: { resolve?: (value: T) => void } = {};
  const promise = new Promise<T>((resolve) => {
    // eslint-disable-next-line @silverhand/fp/no-mutation -- capture Promise executor resolver for test control
    holder.resolve = resolve;
  });

  return {
    promise,
    resolve: (value: T) => {
      holder.resolve?.(value);
    },
  };
};

describe('BuildIntegrityChecker', () => {
  const {
    isDevFeaturesEnabled,
    isCloud,
    isProduction,
    isIntegrationTest,
    buildManifestPublicKey,
    buildManifestRoot,
  } = EnvSet.values;

  afterEach(() => {
    jest.clearAllMocks();
    BuildIntegrityChecker.shared.reset();
    Reflect.set(EnvSet.values, 'isDevFeaturesEnabled', isDevFeaturesEnabled);
    Reflect.set(EnvSet.values, 'isCloud', isCloud);
    Reflect.set(EnvSet.values, 'isProduction', isProduction);
    Reflect.set(EnvSet.values, 'isIntegrationTest', isIntegrationTest);
    Reflect.set(EnvSet.values, 'buildManifestPublicKey', buildManifestPublicKey);
    Reflect.set(EnvSet.values, 'buildManifestRoot', buildManifestRoot);
  });

  it('skips verification when dev features are disabled', async () => {
    Reflect.set(EnvSet.values, 'isDevFeaturesEnabled', false);
    Reflect.set(EnvSet.values, 'isCloud', false);
    Reflect.set(EnvSet.values, 'isProduction', true);

    BuildIntegrityChecker.shared.start();
    await expect(BuildIntegrityChecker.shared.waitForCheck()).resolves.toBeUndefined();
    expect(verifyBuildIntegrity).not.toHaveBeenCalled();
  });

  it('skips verification on Cloud', async () => {
    Reflect.set(EnvSet.values, 'isDevFeaturesEnabled', true);
    Reflect.set(EnvSet.values, 'isCloud', true);
    Reflect.set(EnvSet.values, 'isProduction', true);

    BuildIntegrityChecker.shared.start();
    await expect(BuildIntegrityChecker.shared.waitForCheck()).resolves.toBeUndefined();
    expect(verifyBuildIntegrity).not.toHaveBeenCalled();
  });

  it('skips verification in local development without test overrides', async () => {
    Reflect.set(EnvSet.values, 'isDevFeaturesEnabled', true);
    Reflect.set(EnvSet.values, 'isCloud', false);
    Reflect.set(EnvSet.values, 'isProduction', false);
    Reflect.set(EnvSet.values, 'isIntegrationTest', false);
    Reflect.set(EnvSet.values, 'buildManifestPublicKey', undefined);
    Reflect.set(EnvSet.values, 'buildManifestRoot', undefined);

    BuildIntegrityChecker.shared.start();
    await expect(BuildIntegrityChecker.shared.waitForCheck()).resolves.toBeUndefined();
    expect(verifyBuildIntegrity).not.toHaveBeenCalled();
  });

  it('returns undefined while checking and caches the resolved status afterward', async () => {
    Reflect.set(EnvSet.values, 'isDevFeaturesEnabled', true);
    Reflect.set(EnvSet.values, 'isCloud', false);
    Reflect.set(EnvSet.values, 'isProduction', true);
    Reflect.set(EnvSet.values, 'isIntegrationTest', false);

    const { promise, resolve } = createDeferred<BuildIntegrityStatus>();
    verifyBuildIntegrity.mockImplementationOnce(async () => promise);

    BuildIntegrityChecker.shared.start();
    BuildIntegrityChecker.shared.start();
    expect(verifyBuildIntegrity).toHaveBeenCalledTimes(1);
    expect(BuildIntegrityChecker.shared.getStatus()).toBeUndefined();

    resolve(BuildIntegrityStatus.Unofficial);
    await expect(BuildIntegrityChecker.shared.waitForCheck()).resolves.toBe(
      BuildIntegrityStatus.Unofficial
    );
    expect(BuildIntegrityChecker.shared.getStatus()).toBe(BuildIntegrityStatus.Unofficial);
  });

  it('runs verification outside production when a manifest override is set', async () => {
    Reflect.set(EnvSet.values, 'isDevFeaturesEnabled', true);
    Reflect.set(EnvSet.values, 'isCloud', false);
    Reflect.set(EnvSet.values, 'isProduction', false);
    Reflect.set(EnvSet.values, 'isIntegrationTest', false);
    Reflect.set(EnvSet.values, 'buildManifestRoot', '/tmp/fake-logto');

    BuildIntegrityChecker.shared.start();
    await expect(BuildIntegrityChecker.shared.waitForCheck()).resolves.toBe(
      BuildIntegrityStatus.Official
    );
    expect(verifyBuildIntegrity).toHaveBeenCalledTimes(1);
  });
});
