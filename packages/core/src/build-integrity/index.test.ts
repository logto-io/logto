import { BuildIntegrityStatus } from '@logto/schemas';
import { createMockUtils, pickDefault } from '@logto/shared/esm';

import { EnvSet } from '#src/env-set/index.js';

const { jest } = import.meta;
const { mockEsm } = createMockUtils(jest);

const verifyBuildIntegrity = jest.fn(
  async (): Promise<BuildIntegrityStatus | undefined> => BuildIntegrityStatus.Official
);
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
  const { isCloud, isProduction, isIntegrationTest, buildManifestRoot } = EnvSet.values;

  afterEach(() => {
    jest.clearAllMocks();
    Reflect.set(EnvSet.values, 'isCloud', isCloud);
    Reflect.set(EnvSet.values, 'isProduction', isProduction);
    Reflect.set(EnvSet.values, 'isIntegrationTest', isIntegrationTest);
    Reflect.set(EnvSet.values, 'buildManifestRoot', buildManifestRoot);
  });

  it('skips verification on Cloud', async () => {
    Reflect.set(EnvSet.values, 'isCloud', true);
    Reflect.set(EnvSet.values, 'isProduction', true);

    const checker = new BuildIntegrityChecker();
    await checker.start();

    expect(checker.getStatus()).toBeUndefined();
    expect(verifyBuildIntegrity).not.toHaveBeenCalled();
  });

  it('skips verification in local development without test overrides', async () => {
    Reflect.set(EnvSet.values, 'isCloud', false);
    Reflect.set(EnvSet.values, 'isProduction', false);
    Reflect.set(EnvSet.values, 'isIntegrationTest', false);
    Reflect.set(EnvSet.values, 'buildManifestRoot', undefined);

    const checker = new BuildIntegrityChecker();
    await checker.start();

    expect(checker.getStatus()).toBeUndefined();
    expect(verifyBuildIntegrity).not.toHaveBeenCalled();
  });

  it('returns undefined while checking and caches the resolved status afterward', async () => {
    Reflect.set(EnvSet.values, 'isCloud', false);
    Reflect.set(EnvSet.values, 'isProduction', true);
    Reflect.set(EnvSet.values, 'isIntegrationTest', false);

    const { promise, resolve } = createDeferred<BuildIntegrityStatus>();
    verifyBuildIntegrity.mockImplementationOnce(async () => promise);

    const checker = new BuildIntegrityChecker();
    const first = checker.start();
    const second = checker.start();

    expect(verifyBuildIntegrity).toHaveBeenCalledTimes(1);
    expect(checker.getStatus()).toBeUndefined();

    resolve(BuildIntegrityStatus.Unofficial);
    await Promise.all([first, second]);

    expect(checker.getStatus()).toBe(BuildIntegrityStatus.Unofficial);
    await checker.start();
    expect(verifyBuildIntegrity).toHaveBeenCalledTimes(1);
  });

  it('runs verification outside production when a manifest override is set', async () => {
    Reflect.set(EnvSet.values, 'isCloud', false);
    Reflect.set(EnvSet.values, 'isProduction', false);
    Reflect.set(EnvSet.values, 'isIntegrationTest', false);
    Reflect.set(EnvSet.values, 'buildManifestRoot', '/tmp/fake-logto');

    const checker = new BuildIntegrityChecker();
    await checker.start();

    expect(checker.getStatus()).toBe(BuildIntegrityStatus.Official);
    expect(verifyBuildIntegrity).toHaveBeenCalledTimes(1);
  });

  it('leaves status undefined and does not retry when verification fails unexpectedly', async () => {
    Reflect.set(EnvSet.values, 'isCloud', false);
    Reflect.set(EnvSet.values, 'isProduction', true);
    Reflect.set(EnvSet.values, 'isIntegrationTest', false);
    // eslint-disable-next-line unicorn/no-useless-undefined -- mock unexpected verification failure
    verifyBuildIntegrity.mockResolvedValueOnce(undefined);

    const checker = new BuildIntegrityChecker();
    await checker.start();
    await checker.start();

    expect(checker.getStatus()).toBeUndefined();
    expect(verifyBuildIntegrity).toHaveBeenCalledTimes(1);
  });
});
