import { EnvSet } from '#src/env-set/index.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';

import { getEffectivePhoneCountryCodeAllowlist } from './verification-code-phone.js';

const originalAllowlist = EnvSet.values.phoneCountryCodeAllowlist;

afterEach(() => {
  Reflect.set(EnvSet.values, 'phoneCountryCodeAllowlist', originalAllowlist);
  resetDevFeaturesEnabled();
});

describe('getEffectivePhoneCountryCodeAllowlist', () => {
  it('returns the configured list when dev features are enabled', () => {
    Reflect.set(EnvSet.values, 'phoneCountryCodeAllowlist', ['86', '1']);

    expect(getEffectivePhoneCountryCodeAllowlist()).toEqual(['86', '1']);
  });

  it('returns an empty list when dev features are disabled', () => {
    Reflect.set(EnvSet.values, 'phoneCountryCodeAllowlist', ['86']);
    setDevFeaturesEnabled(false);

    expect(getEffectivePhoneCountryCodeAllowlist()).toEqual([]);
  });
});
