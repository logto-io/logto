import { EnvSet } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';

import {
  assertPhoneNumberAllowedForVerificationCode,
  getEffectivePhoneCountryCodeAllowlist,
} from './verification-code-phone.js';

const originalAllowlist = EnvSet.values.phoneCountryCodeAllowlist;

afterEach(() => {
  Reflect.set(EnvSet.values, 'phoneCountryCodeAllowlist', originalAllowlist);
  resetDevFeaturesEnabled();
});

const getRejection = (phone: string) => {
  try {
    assertPhoneNumberAllowedForVerificationCode(phone);
  } catch (error: unknown) {
    return error;
  }
};

const expectNotAllowed = (phone: string) => {
  const error = getRejection(phone);

  expect(error).toBeInstanceOf(RequestError);
  expect(error).toMatchObject({
    code: 'verification_code.phone_number_not_allowed',
    status: 422,
  });
};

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

describe('assertPhoneNumberAllowedForVerificationCode', () => {
  it('allows any phone when the allowlist is empty', () => {
    Reflect.set(EnvSet.values, 'phoneCountryCodeAllowlist', []);

    expect(getRejection('14155550100')).toBeUndefined();
    expect(getRejection('0')).toBeUndefined();
  });

  it('allows configured calling codes and rejects disallowed or unparseable phones', () => {
    Reflect.set(EnvSet.values, 'phoneCountryCodeAllowlist', ['86']);

    expect(getRejection('8613800138000')).toBeUndefined();
    expect(getRejection('+86 138 0013 8000')).toBeUndefined();

    expectNotAllowed('14155550100');
    expectNotAllowed('13800138000');
    expectNotAllowed('0');
  });

  it('treats digit-only values as E.164 with an implicit plus and allows shared NANP codes', () => {
    Reflect.set(EnvSet.values, 'phoneCountryCodeAllowlist', ['1']);

    expect(getRejection('13800138000')).toBeUndefined();
    expect(getRejection('+12425550100')).toBeUndefined();
  });

  it('allows any phone when dev features are disabled', () => {
    Reflect.set(EnvSet.values, 'phoneCountryCodeAllowlist', ['86']);
    setDevFeaturesEnabled(false);

    expect(getRejection('14155550100')).toBeUndefined();
  });
});
