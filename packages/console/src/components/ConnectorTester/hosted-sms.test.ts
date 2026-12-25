import { getLimitTooLowValues } from '@/utils/messaging';

import { getDestination, getServerBlocker, getSmsBlocker } from './hosted-sms';

const countries = {
  smsAllowedCountries: ['US', 'HK'],
  supportedCountries: [
    { countryCode: 'HK', priceMicroUsd: 75_000 },
    { countryCode: 'US', priceMicroUsd: 58_300 },
  ],
  excludedCountries: [],
};
const wallet = {
  paidBalanceMicroUsd: 58_300,
  smsDailySpendMicroUsd: 41_700,
  smsDailySpendLimitMicroUsd: 100_000,
};

describe('built-in SMS test', () => {
  it('resolves valid destinations rather than guessing from a shared calling code', () => {
    expect(getDestination('+1')).toBeUndefined();
    expect(getDestination('+1 (202) 555-0123')).toEqual({
      phone: '12025550123',
      countryCode: 'US',
    });
    expect(getDestination('+1 416 555 0123')?.countryCode).toBe('CA');
  });

  it('checks the cheapest enabled rate until the actual destination is known', () => {
    expect(getSmsBlocker(countries, wallet)).toBeUndefined();
    expect(getSmsBlocker(countries, wallet, 'US')).toBeUndefined();
    expect(getSmsBlocker(countries, wallet, 'HK')).toBe('limit');
    expect(getSmsBlocker(countries, { ...wallet, smsDailySpendLimitMicroUsd: null }, 'HK')).toBe(
      'balance'
    );
    expect(getSmsBlocker(countries, { ...wallet, smsDailySpendLimitMicroUsd: 0 })).toBe('paused');
    expect(getSmsBlocker(countries, { ...wallet, paidBalanceMicroUsd: 58_299 }, 'US')).toBe(
      'balance'
    );
  });

  it('asks for a higher limit only when a reset cannot make the message affordable', () => {
    const unspent = { ...wallet, paidBalanceMicroUsd: 20_000_000, smsDailySpendMicroUsd: 0 };
    const withLimit = (limit: number) => ({ ...unspent, smsDailySpendLimitMicroUsd: limit });
    expect(getSmsBlocker(countries, withLimit(74_999), 'HK')).toBe('limit_too_low');
    expect(getSmsBlocker(countries, withLimit(74_999), 'US')).toBeUndefined();
    expect(getSmsBlocker(countries, withLimit(74_999))).toBeUndefined();
    expect(getSmsBlocker(countries, withLimit(58_299))).toBe('limit_too_low');
    expect(getSmsBlocker(countries, withLimit(75_000), 'HK')).toBeUndefined();
    expect(getSmsBlocker(countries, { ...withLimit(75_000), smsDailySpendMicroUsd: 1 }, 'HK')).toBe(
      'limit'
    );
  });

  it('suggests the lowest whole-cent limit that covers the price', () => {
    expect(getLimitTooLowValues(122_300)).toEqual({ price: '$0.1223', minimum: '$0.13' });
    expect(getLimitTooLowValues(130_000)).toEqual({ price: '$0.13', minimum: '$0.13' });
  });

  it('distinguishes unsupported countries from disabled destinations', () => {
    const stale = { ...countries, smsAllowedCountries: ['CA'] };
    expect(getSmsBlocker(stale, wallet)).toBe('no_countries');
    expect(getSmsBlocker(stale, wallet, 'CA')).toBe('unsupported');
    expect(getSmsBlocker(stale, wallet, 'US')).toBe('disabled');
  });

  it('distinguishes rejected sends and generic throttling from billing problems', () => {
    expect(getServerBlocker('daily_spend_limit_exceeded')).toBe('limit');
    expect(getServerBlocker('insufficient_balance')).toBe('balance');
    expect(getServerBlocker('send_rejected')).toBe('rejected');
    expect(getServerBlocker('rate_limited')).toBeUndefined();
  });
});
