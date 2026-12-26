import { assert, expect, it, vi } from 'vitest';

import { loadConnectorFactories } from './factories.js';
import { buildRawConnector } from './utils.js';

vi.mock('./loader.js', () => ({
  loadConnector:
    async (path: string) =>
    async ({ isDevFeaturesEnabled }: { isDevFeaturesEnabled?: boolean }) => ({
      type: 'Social',
      metadata: {
        id: path,
        logo: '',
        readme: '',
        formItems: isDevFeaturesEnabled ? [{ key: 'dev' }] : [],
      },
      configGuard: {},
    }),
}));

it.each([false, true])(
  'uses the same dev feature setting (%s) for cached factory metadata and connector instances',
  async (enabled) => {
    const [factory] = await loadConnectorFactories(
      [{ name: 'test', path: 'test' }],
      false,
      enabled
    );
    assert.isDefined(factory);
    const { rawMetadata } = await buildRawConnector(factory);
    expect(factory.metadata.formItems).toEqual(enabled ? [{ key: 'dev' }] : []);
    expect(rawMetadata.formItems).toEqual(factory.metadata.formItems);
  }
);
