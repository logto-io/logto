import { accountStorage } from './session-storage';
import {
  clearAllSocialRedirectFallbackContexts,
  consumeSocialRedirectFallbackContext,
  getSocialRedirectFallbackContextByState,
  removeSocialRedirectFallbackContext,
  resolvePendingSocialFlow,
  restoreSocialRedirectFlowParameters,
  storeSocialRedirectFallbackContext,
  sweepExpiredSocialRedirectFallbackContexts,
  type SocialRedirectFallbackContext,
  type StoreSocialRedirectFallbackInput,
} from './social-redirect-fallback-context';

const fallbackKeyPrefix = 'logto:account-center:social-redirect-fallback:';
const unsafeScriptUrl = `${'javascript'}:alert(1)`;

const loadCallback = (pathname: string, state = 'ac_teststate123') => {
  window.history.replaceState(null, '', `${pathname}?code=foo&state=${state}`);
  restoreSocialRedirectFlowParameters();
};

const createTestInput = (
  overrides?: Partial<StoreSocialRedirectFallbackInput>
): StoreSocialRedirectFallbackInput => ({
  state: 'ac_teststate123',
  connectorId: 'qq-web',
  verificationRecordId: 'verification-record-456',
  expiresAt: new Date(Date.now() + 600_000).toISOString(),
  mode: 'add',
  pendingReturn: 'http://localhost/account/security',
  showSuccess: true,
  uiLocales: 'zh-CN',
  ...overrides,
});

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  jest.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

describe('storeSocialRedirectFallbackContext + getSocialRedirectFallbackContextByState', () => {
  it('round-trips a valid fallback context', () => {
    const input = createTestInput();
    storeSocialRedirectFallbackContext(input);

    const result = getSocialRedirectFallbackContextByState(input.state);
    expect(result).toMatchObject(input);
    expect(result?.createdAt).toEqual(expect.any(Number));
    expect(result?.fallbackExpiresAt).toEqual(expect.any(Number));
    expect(result!.fallbackExpiresAt).toBeGreaterThan(result!.createdAt);
  });

  it('supports change mode without optional flow parameters', () => {
    const input = createTestInput({
      mode: 'change',
      pendingReturn: undefined,
      showSuccess: undefined,
      uiLocales: undefined,
    });
    storeSocialRedirectFallbackContext(input);

    const result = getSocialRedirectFallbackContextByState(input.state);
    expect(result).toMatchObject({
      state: input.state,
      connectorId: input.connectorId,
      verificationRecordId: input.verificationRecordId,
      expiresAt: input.expiresAt,
      mode: 'change',
    });
    expect(result?.pendingReturn).toBeUndefined();
    expect(result?.showSuccess).toBeUndefined();
    expect(result?.uiLocales).toBeUndefined();
  });

  it('drops non-http(s) pendingReturn URLs before storing', () => {
    const input = createTestInput({ pendingReturn: unsafeScriptUrl });
    storeSocialRedirectFallbackContext(input);

    const result = getSocialRedirectFallbackContextByState(input.state);
    expect(result).toBeDefined();
    expect(result?.pendingReturn).toBeUndefined();
  });

  it('does not store already-expired verification records', () => {
    const input = createTestInput({
      expiresAt: new Date(Date.now() - 1000).toISOString(),
    });
    storeSocialRedirectFallbackContext(input);

    expect(getSocialRedirectFallbackContextByState(input.state)).toBeUndefined();
  });

  it('returns undefined for non-existent state', () => {
    expect(getSocialRedirectFallbackContextByState('non-existent')).toBeUndefined();
  });
});

describe('consumeSocialRedirectFallbackContext', () => {
  it('returns the context once and deletes the key', () => {
    const input = createTestInput();
    storeSocialRedirectFallbackContext(input);

    const result = consumeSocialRedirectFallbackContext(input.state);
    expect(result).toMatchObject(input);

    expect(getSocialRedirectFallbackContextByState(input.state)).toBeUndefined();
    expect(localStorage.getItem(`${fallbackKeyPrefix}${input.state}`)).toBeNull();
  });

  it('returns undefined for non-existent state', () => {
    expect(consumeSocialRedirectFallbackContext('non-existent')).toBeUndefined();
  });
});

describe('removeSocialRedirectFallbackContext + clearAllSocialRedirectFallbackContexts', () => {
  it('removes a stored key and is idempotent', () => {
    const input = createTestInput();
    storeSocialRedirectFallbackContext(input);

    removeSocialRedirectFallbackContext(input.state);
    expect(getSocialRedirectFallbackContextByState(input.state)).toBeUndefined();

    expect(() => {
      removeSocialRedirectFallbackContext(input.state);
    }).not.toThrow();
  });

  it('clears only Account Center fallback keys on clearAll', () => {
    localStorage.setItem('unrelated-key', 'keep-me');
    storeSocialRedirectFallbackContext(createTestInput({ state: 'ac_1' }));
    storeSocialRedirectFallbackContext(createTestInput({ state: 'ac_2' }));

    clearAllSocialRedirectFallbackContexts();

    expect(getSocialRedirectFallbackContextByState('ac_1')).toBeUndefined();
    expect(getSocialRedirectFallbackContextByState('ac_2')).toBeUndefined();
    expect(localStorage.getItem('unrelated-key')).toBe('keep-me');
  });
});

describe('expiration, malformed data, and sweeping', () => {
  it('returns undefined and removes key when fallbackExpiresAt is in the past', () => {
    const input = createTestInput();
    storeSocialRedirectFallbackContext(input);

    const key = `${fallbackKeyPrefix}${input.state}`;
    const stored = JSON.parse(localStorage.getItem(key)!) as SocialRedirectFallbackContext;
    localStorage.setItem(key, JSON.stringify({ ...stored, fallbackExpiresAt: Date.now() - 1000 }));

    expect(getSocialRedirectFallbackContextByState(input.state)).toBeUndefined();
    expect(localStorage.getItem(key)).toBeNull();
  });

  it('caps fallbackExpiresAt at 10 minutes even when server expiresAt is further out', () => {
    const now = 1_700_000_000_000;
    const dateNowSpy = jest.spyOn(Date, 'now').mockReturnValue(now);

    const input = createTestInput({
      expiresAt: new Date(now + 60 * 60 * 1000).toISOString(),
    });
    storeSocialRedirectFallbackContext(input);

    dateNowSpy.mockReturnValue(now + 10 * 60 * 1000 + 1);
    expect(getSocialRedirectFallbackContextByState(input.state)).toBeUndefined();
  });

  it('returns undefined and removes key when server expiresAt is in the past', () => {
    const input = createTestInput();
    storeSocialRedirectFallbackContext(input);

    const key = `${fallbackKeyPrefix}${input.state}`;
    const stored = JSON.parse(localStorage.getItem(key)!) as SocialRedirectFallbackContext;
    localStorage.setItem(
      key,
      JSON.stringify({ ...stored, expiresAt: new Date(Date.now() - 1000).toISOString() })
    );

    expect(getSocialRedirectFallbackContextByState(input.state)).toBeUndefined();
    expect(localStorage.getItem(key)).toBeNull();
  });

  it('removes malformed JSON, schema-invalid entries, and invalid pendingReturn URLs', () => {
    localStorage.setItem(`${fallbackKeyPrefix}bad-json`, '{broken');
    localStorage.setItem(
      `${fallbackKeyPrefix}schema-invalid`,
      JSON.stringify({ state: 'schema-invalid' })
    );

    const valid = createTestInput({ state: 'ac_bad_return' });
    storeSocialRedirectFallbackContext(valid);
    const badReturnKey = `${fallbackKeyPrefix}ac_bad_return`;
    const stored = JSON.parse(localStorage.getItem(badReturnKey)!) as SocialRedirectFallbackContext;
    localStorage.setItem(
      badReturnKey,
      JSON.stringify({ ...stored, pendingReturn: unsafeScriptUrl })
    );

    expect(getSocialRedirectFallbackContextByState('bad-json')).toBeUndefined();
    expect(getSocialRedirectFallbackContextByState('schema-invalid')).toBeUndefined();
    expect(getSocialRedirectFallbackContextByState('ac_bad_return')).toBeUndefined();
    expect(localStorage.getItem(`${fallbackKeyPrefix}bad-json`)).toBeNull();
    expect(localStorage.getItem(`${fallbackKeyPrefix}schema-invalid`)).toBeNull();
    expect(localStorage.getItem(badReturnKey)).toBeNull();
  });

  it('sweeps only expired and malformed prefixed entries', () => {
    localStorage.setItem('other-key', 'other-value');
    const expired = createTestInput({ state: 'ac_expired' });
    const valid = createTestInput({ state: 'ac_valid' });
    storeSocialRedirectFallbackContext(expired);
    storeSocialRedirectFallbackContext(valid);

    const expiredKey = `${fallbackKeyPrefix}ac_expired`;
    const stored = JSON.parse(localStorage.getItem(expiredKey)!) as SocialRedirectFallbackContext;
    localStorage.setItem(
      expiredKey,
      JSON.stringify({ ...stored, fallbackExpiresAt: Date.now() - 1000 })
    );
    localStorage.setItem(`${fallbackKeyPrefix}malformed`, 'not-json');

    sweepExpiredSocialRedirectFallbackContexts();

    expect(localStorage.getItem(expiredKey)).toBeNull();
    expect(localStorage.getItem(`${fallbackKeyPrefix}malformed`)).toBeNull();
    expect(getSocialRedirectFallbackContextByState('ac_valid')).toMatchObject(valid);
    expect(localStorage.getItem('other-key')).toBe('other-value');
  });

  it('never throws when localStorage is unavailable', () => {
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Storage unavailable');
    });
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Storage unavailable');
    });
    jest.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('Storage unavailable');
    });

    expect(() => {
      storeSocialRedirectFallbackContext(createTestInput());
    }).not.toThrow();
    expect(getSocialRedirectFallbackContextByState('ac_teststate123')).toBeUndefined();
    expect(consumeSocialRedirectFallbackContext('ac_teststate123')).toBeUndefined();
    expect(() => {
      removeSocialRedirectFallbackContext('ac_teststate123');
    }).not.toThrow();
    expect(() => {
      sweepExpiredSocialRedirectFallbackContexts();
    }).not.toThrow();
    expect(() => {
      clearAllSocialRedirectFallbackContexts();
    }).not.toThrow();
  });
});

describe('restoreSocialRedirectFlowParameters', () => {
  it('restores uiLocales on social callback when sessionStorage is empty and keeps the fallback', () => {
    storeSocialRedirectFallbackContext(createTestInput({ uiLocales: 'zh-CN' }));
    loadCallback('/account/callback/social/qq-web');

    expect(accountStorage.uiLocales.get()).toBe('zh-CN');
    expect(getSocialRedirectFallbackContextByState('ac_teststate123')).toBeDefined();
  });

  it('does nothing when sessionStorage already holds a social flow record for the connector', () => {
    storeSocialRedirectFallbackContext(createTestInput({ uiLocales: 'zh-CN' }));
    accountStorage.socialFlow.setPending('qq-web', {
      verificationRecordId: 'other-id',
      expiresAt: new Date(Date.now() + 600_000).toISOString(),
      state: 'ac_other',
      mode: 'add',
    });

    loadCallback('/account/callback/social/qq-web');

    expect(accountStorage.uiLocales.get()).toBeUndefined();
  });

  it.each([
    ['another connector', '/account/callback/social/google-web', 'ac_teststate123'],
    ['an unknown state', '/account/callback/social/qq-web', 'ac_unknown'],
    ['a non-callback page', '/account/security', 'ac_teststate123'],
    ['a nested path', '/account/callback/social/qq-web/extra', 'ac_teststate123'],
  ])('does nothing for %s', (_, pathname, state) => {
    storeSocialRedirectFallbackContext(createTestInput({ uiLocales: 'zh-CN' }));
    loadCallback(pathname, state);

    expect(accountStorage.uiLocales.get()).toBeUndefined();
  });
});

describe('resolvePendingSocialFlow', () => {
  it('uses sessionStorage on the normal path and cleans up the localStorage fallback', () => {
    const input = createTestInput();
    accountStorage.socialFlow.setPending(input.connectorId, {
      verificationRecordId: input.verificationRecordId,
      expiresAt: input.expiresAt,
      state: input.state,
      mode: input.mode,
    });
    storeSocialRedirectFallbackContext(input);

    const result = resolvePendingSocialFlow(input.connectorId, input.state);

    expect(result).toEqual({
      status: 'valid',
      record: {
        status: 'pending',
        verificationRecordId: input.verificationRecordId,
        expiresAt: input.expiresAt,
        state: input.state,
        mode: input.mode,
      },
    });
    expect(getSocialRedirectFallbackContextByState(input.state)).toBeUndefined();
  });

  it('rejects state mismatch without consulting localStorage fallback', () => {
    const sessionState = 'ac_session_state';
    const otherTabState = 'ac_other_tab_state';
    const expiresAt = new Date(Date.now() + 600_000).toISOString();

    accountStorage.socialFlow.setPending('qq-web', {
      verificationRecordId: 'session-vr',
      expiresAt,
      state: sessionState,
      mode: 'add',
    });
    storeSocialRedirectFallbackContext(
      createTestInput({ state: sessionState, verificationRecordId: 'session-vr', expiresAt })
    );
    storeSocialRedirectFallbackContext(
      createTestInput({ state: otherTabState, verificationRecordId: 'other-vr', expiresAt })
    );

    const result = resolvePendingSocialFlow('qq-web', otherTabState);

    expect(result).toEqual({ status: 'invalid', error: 'invalid_connector_auth' });
    // Session's own fallback is cleaned up; the other state in localStorage is untouched
    expect(getSocialRedirectFallbackContextByState(sessionState)).toBeUndefined();
    expect(getSocialRedirectFallbackContextByState(otherTabState)).toBeDefined();
  });

  it('rejects already-verified session records without consulting fallback', () => {
    const input = createTestInput();
    accountStorage.socialFlow.setVerified(input.connectorId, {
      verificationRecordId: input.verificationRecordId,
      expiresAt: input.expiresAt,
      mode: input.mode,
    });
    storeSocialRedirectFallbackContext(input);

    const result = resolvePendingSocialFlow(input.connectorId, input.state);

    expect(result).toEqual({ status: 'invalid', error: 'invalid_session' });
    expect(getSocialRedirectFallbackContextByState(input.state)).toBeDefined();
  });

  it('recovers from localStorage fallback when sessionStorage is empty, consumes it, and restores flow parameters', () => {
    const input = createTestInput({
      mode: 'change',
      pendingReturn: 'https://app.example.com/settings',
      showSuccess: true,
      uiLocales: 'ja',
    });
    storeSocialRedirectFallbackContext(input);

    const result = resolvePendingSocialFlow(input.connectorId, input.state);

    expect(result).toEqual({
      status: 'valid',
      record: {
        status: 'pending',
        verificationRecordId: input.verificationRecordId,
        expiresAt: input.expiresAt,
        state: input.state,
        mode: 'change',
      },
    });
    expect(getSocialRedirectFallbackContextByState(input.state)).toBeUndefined();
    expect(accountStorage.pendingReturn.get()).toBe('https://app.example.com/settings');
    expect(accountStorage.showSuccess.get()).toBe(true);
    expect(accountStorage.uiLocales.get()).toBe('ja');

    // One-time use: a replay attempt fails
    expect(resolvePendingSocialFlow(input.connectorId, input.state)).toEqual({
      status: 'invalid',
      error: 'invalid_session',
    });
  });

  it('rejects when fallback connectorId does not match the callback connector', () => {
    const input = createTestInput({ connectorId: 'qq-web' });
    storeSocialRedirectFallbackContext(input);

    const result = resolvePendingSocialFlow('google-web', input.state);

    expect(result).toEqual({ status: 'invalid', error: 'invalid_connector_auth' });
    expect(getSocialRedirectFallbackContextByState(input.state)).toBeUndefined();
    expect(accountStorage.pendingReturn.get()).toBeUndefined();
    expect(accountStorage.uiLocales.get()).toBeUndefined();
  });

  it('returns invalid_session when sessionStorage is empty and state is missing or unknown', () => {
    expect(resolvePendingSocialFlow('qq-web')).toEqual({
      status: 'invalid',
      error: 'invalid_session',
    });
    expect(resolvePendingSocialFlow('qq-web', 'ac_missing')).toEqual({
      status: 'invalid',
      error: 'invalid_session',
    });
  });
});
