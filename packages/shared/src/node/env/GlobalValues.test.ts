import { noop } from '@silverhand/essentials';
import { afterEach, describe, expect, it, vi } from 'vitest';

import GlobalValues, {
  parseDatabaseAutoAlterationEnv,
  parseNonNegativeIntegerEnv,
  parseTimeoutEnv,
} from './GlobalValues.js';

const createGlobalValues = () => {
  vi.stubEnv('DB_URL', 'postgres://postgres:password@localhost:5432/logto');
  return new GlobalValues();
};

const unsetEnvironmentVariable = (key: string) => {
  vi.stubEnv(key, '');
  Reflect.deleteProperty(process.env, key);
};

/** The current name, and the narrower one it replaced, which stays supported. */
const optOutVariables = ['SSRF_PROTECTION_DISABLED', 'OIDC_PROVIDER_SSRF_PROTECTION_DISABLED'];

describe('SSRF protection', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('is enabled by default in self-hosted deployments', () => {
    unsetEnvironmentVariable('IS_CLOUD');
    for (const variable of optOutVariables) {
      unsetEnvironmentVariable(variable);
    }

    const values = createGlobalValues();
    expect(values.isSsrfProtectionEnabled).toBe(true);
    expect(values.isOidcProviderSsrfProtectionEnabled).toBe(true);
  });

  describe.each(optOutVariables)('%s', (variable) => {
    it('can disable the protection in self-hosted deployments', () => {
      unsetEnvironmentVariable('IS_CLOUD');
      for (const other of optOutVariables) {
        unsetEnvironmentVariable(other);
      }
      vi.stubEnv(variable, 'true');

      const values = createGlobalValues();
      expect(values.isSsrfProtectionEnabled).toBe(false);
      expect(values.isOidcProviderSsrfProtectionEnabled).toBe(false);
    });

    it.each(['', 'false', 'flase'])('stays enabled when the opt-out value is: %s', (value) => {
      unsetEnvironmentVariable('IS_CLOUD');
      for (const other of optOutVariables) {
        unsetEnvironmentVariable(other);
      }
      vi.stubEnv(variable, value);

      expect(createGlobalValues().isSsrfProtectionEnabled).toBe(true);
    });

    it('stays enabled in Cloud when the environment variable is true', () => {
      vi.stubEnv('IS_CLOUD', 'true');
      vi.stubEnv(variable, 'true');

      expect(createGlobalValues().isSsrfProtectionEnabled).toBe(true);
    });
  });

  describe('ssrfAllowedAddresses', () => {
    it('parses comma-separated entries with trimming in self-hosted deployments', () => {
      unsetEnvironmentVariable('IS_CLOUD');
      vi.stubEnv('SSRF_ALLOWED_ADDRESSES', ' 127.0.0.1, 10.0.0.0/8 , ::1 ');

      expect(createGlobalValues().ssrfAllowedAddresses).toEqual(['127.0.0.1', '10.0.0.0/8', '::1']);
    });

    it('builds the allowlist during initialization', () => {
      unsetEnvironmentVariable('IS_CLOUD');
      vi.stubEnv('SSRF_ALLOWED_ADDRESSES', '127.0.0.1,10.0.0.0/8,::1');

      const { ssrfAllowedAddressBlockList } = createGlobalValues();

      expect(ssrfAllowedAddressBlockList?.check('127.0.0.1', 'ipv4')).toBe(true);
      expect(ssrfAllowedAddressBlockList?.check('10.1.2.3', 'ipv4')).toBe(true);
      expect(ssrfAllowedAddressBlockList?.check('::1', 'ipv6')).toBe(true);
      expect(ssrfAllowedAddressBlockList?.check('169.254.169.254', 'ipv4')).toBe(false);
    });

    it.each([
      ['not-an-ip', 'Invalid address'],
      ['127.0.0.0/8/16', 'Invalid address'],
      ['127.0.0.0/', 'Invalid CIDR prefix'],
      ['127.0.0.0/abc', 'Invalid CIDR prefix'],
      ['127.0.0.0/-1', 'Invalid CIDR prefix'],
      ['127.0.0.0/33', 'Invalid CIDR prefix'],
      ['::1/129', 'Invalid CIDR prefix'],
    ])('rejects malformed entry %s during initialization', (entry, message) => {
      unsetEnvironmentVariable('IS_CLOUD');
      vi.stubEnv('SSRF_ALLOWED_ADDRESSES', entry);

      expect(() => createGlobalValues()).toThrow(`${message} in \`SSRF_ALLOWED_ADDRESSES\``);
    });

    it('always returns an empty array in Cloud', () => {
      vi.stubEnv('IS_CLOUD', 'true');
      vi.stubEnv('SSRF_ALLOWED_ADDRESSES', '127.0.0.1,10.0.0.0/8');

      const values = createGlobalValues();

      expect(values.ssrfAllowedAddresses).toEqual([]);
      expect(values.ssrfAllowedAddressBlockList).toBeUndefined();
    });
  });
});

describe('parseTimeoutEnv', () => {
  it('returns undefined for missing, blank, or invalid values', () => {
    expect(parseTimeoutEnv()).toBeUndefined();
    expect(parseTimeoutEnv('')).toBeUndefined();
    expect(parseTimeoutEnv('   ')).toBeUndefined();
    expect(parseTimeoutEnv('abc')).toBeUndefined();
    expect(parseTimeoutEnv('123abc')).toBeUndefined();
  });

  it('returns DISABLE_TIMEOUT for the sentinel value', () => {
    expect(parseTimeoutEnv('DISABLE_TIMEOUT')).toBe('DISABLE_TIMEOUT');
    expect(parseTimeoutEnv(' DISABLE_TIMEOUT ')).toBe('DISABLE_TIMEOUT');
  });

  it('parses numeric timeout values', () => {
    expect(parseTimeoutEnv('5000')).toBe(5000);
    expect(parseTimeoutEnv(' 15 ')).toBe(15);
    expect(parseTimeoutEnv('0')).toBe(0);
  });

  it('accepts negative and decimal values as numbers', () => {
    expect(parseTimeoutEnv('-1')).toBe(-1);
    expect(parseTimeoutEnv('1.5')).toBe(1.5);
  });
});

describe('parseNonNegativeIntegerEnv', () => {
  it('returns the fallback for missing, blank, negative, decimal, invalid, or unsafe integer values', () => {
    expect(parseNonNegativeIntegerEnv()).toBe(0);
    expect(parseNonNegativeIntegerEnv('')).toBe(0);
    expect(parseNonNegativeIntegerEnv('   ')).toBe(0);
    expect(parseNonNegativeIntegerEnv('-1')).toBe(0);
    expect(parseNonNegativeIntegerEnv('1.5')).toBe(0);
    expect(parseNonNegativeIntegerEnv('abc')).toBe(0);
    expect(parseNonNegativeIntegerEnv('9007199254740992')).toBe(0);
    expect(parseNonNegativeIntegerEnv('abc', 30)).toBe(30);
  });

  it('parses non-negative integer values', () => {
    expect(parseNonNegativeIntegerEnv('0')).toBe(0);
    expect(parseNonNegativeIntegerEnv('60')).toBe(60);
    expect(parseNonNegativeIntegerEnv(' 14400 ')).toBe(14_400);
  });
});

describe('parseDatabaseAutoAlterationEnv', () => {
  it('treats missing, blank, falsy, or unrecognized values as disabled', () => {
    expect(parseDatabaseAutoAlterationEnv()).toBeUndefined();
    expect(parseDatabaseAutoAlterationEnv('')).toBeUndefined();
    expect(parseDatabaseAutoAlterationEnv('   ')).toBeUndefined();
    expect(parseDatabaseAutoAlterationEnv('0')).toBeUndefined();
    expect(parseDatabaseAutoAlterationEnv('false')).toBeUndefined();
    expect(parseDatabaseAutoAlterationEnv('FALSE')).toBeUndefined();
    expect(parseDatabaseAutoAlterationEnv('no')).toBeUndefined();
    expect(parseDatabaseAutoAlterationEnv('off')).toBeUndefined();
    expect(parseDatabaseAutoAlterationEnv('flase')).toBeUndefined();
    expect(parseDatabaseAutoAlterationEnv('invalid-version')).toBeUndefined();
  });

  it('defaults truthy values to latest', () => {
    expect(parseDatabaseAutoAlterationEnv('1')).toBe('latest');
    expect(parseDatabaseAutoAlterationEnv('true')).toBe('latest');
    expect(parseDatabaseAutoAlterationEnv(' TRUE ')).toBe('latest');
    expect(parseDatabaseAutoAlterationEnv('yes')).toBe('latest');
  });

  it('normalizes latest/next and valid semver targets', () => {
    expect(parseDatabaseAutoAlterationEnv('latest')).toBe('latest');
    expect(parseDatabaseAutoAlterationEnv('LATEST')).toBe('latest');
    expect(parseDatabaseAutoAlterationEnv('next')).toBe('next');
    expect(parseDatabaseAutoAlterationEnv(' NEXT ')).toBe('next');
    expect(parseDatabaseAutoAlterationEnv('v1.47.0')).toBe('1.47.0');
    expect(parseDatabaseAutoAlterationEnv(' 1.47.0-beta.1 ')).toBe('1.47.0-beta.1');
  });
});

describe('dbAutoAlteration', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('is disabled by default', () => {
    unsetEnvironmentVariable('IS_CLOUD');
    unsetEnvironmentVariable('DB_AUTO_ALTERATION');

    expect(createGlobalValues().dbAutoAlteration).toBeUndefined();
  });

  it('parses target in self-hosted deployments', () => {
    unsetEnvironmentVariable('IS_CLOUD');
    vi.stubEnv('DB_AUTO_ALTERATION', 'next');

    expect(createGlobalValues().dbAutoAlteration).toBe('next');
  });

  it('is always disabled in Cloud', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(noop);
    vi.stubEnv('IS_CLOUD', 'true');
    vi.stubEnv('DB_AUTO_ALTERATION', 'invalid');

    expect(createGlobalValues().dbAutoAlteration).toBeUndefined();
    expect(warnSpy).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it('warns on unrecognized values but not on explicit falsy values', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(noop);
    unsetEnvironmentVariable('IS_CLOUD');

    vi.stubEnv('DB_AUTO_ALTERATION', 'false');
    expect(createGlobalValues().dbAutoAlteration).toBeUndefined();
    expect(warnSpy).not.toHaveBeenCalled();

    vi.stubEnv('DB_AUTO_ALTERATION', 'lasest');
    expect(createGlobalValues().dbAutoAlteration).toBeUndefined();
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('"lasest"'));

    warnSpy.mockRestore();
  });
});
