import i18next from 'i18next';

import {
  isValidCountryCode,
  getDefaultCountryCode,
  getDefaultCountryCallingCode,
  getCountryList,
  isAllowedCountryCallingCode,
  formatPhoneNumberWithCountryCallingCode,
} from './country-code';

describe('country-code', () => {
  void i18next.init();

  it('isValidCountryCode', () => {
    expect(isValidCountryCode('CN')).toBeTruthy();
    expect(isValidCountryCode('xy')).toBeFalsy();
  });

  it('getDefaultCountryCode', async () => {
    await i18next.changeLanguage('zh');

    expect(getDefaultCountryCode()).toEqual('CN');

    await i18next.changeLanguage('en');
    expect(getDefaultCountryCode()).toEqual('US');

    await i18next.changeLanguage('zh-CN');
    expect(getDefaultCountryCode()).toEqual('CN');

    await i18next.changeLanguage('zh-TW');
    expect(getDefaultCountryCode()).toEqual('TW');

    await i18next.changeLanguage('en-US');
    expect(getDefaultCountryCode()).toEqual('US');

    await i18next.changeLanguage('en-CA');
    expect(getDefaultCountryCode()).toEqual('CA');

    await i18next.changeLanguage('es-MX');
    expect(getDefaultCountryCode()).toEqual('MX');

    await i18next.changeLanguage('ru');
    expect(getDefaultCountryCode()).toEqual('RU');

    await i18next.changeLanguage('ja');
    expect(getDefaultCountryCode()).toEqual('JP');

    await i18next.changeLanguage('ko');
    expect(getDefaultCountryCode()).toEqual('KR');
  });

  it.each([
    { language: 'ar', countryCode: 'EG', countryCallingCode: '20' },
    { language: 'cs', countryCode: 'CZ', countryCallingCode: '420' },
    { language: 'sv', countryCode: 'SE', countryCallingCode: '46' },
  ])(
    'should default to $countryCode for $language',
    async ({ language, countryCode, countryCallingCode }) => {
      await i18next.changeLanguage(language);

      expect(getDefaultCountryCode()).toEqual(countryCode);
      expect(getDefaultCountryCallingCode()).toEqual(countryCallingCode);
    }
  );

  it('getDefaultCountryCallingCode', async () => {
    await i18next.changeLanguage('zh');
    expect(getDefaultCountryCallingCode()).toEqual('86');

    await i18next.changeLanguage('en');
    expect(getDefaultCountryCallingCode()).toEqual('1');

    await i18next.changeLanguage('zh-CN');
    expect(getDefaultCountryCallingCode()).toEqual('86');

    await i18next.changeLanguage('zh-TW');
    expect(getDefaultCountryCallingCode()).toEqual('886');

    await i18next.changeLanguage('en-US');
    expect(getDefaultCountryCallingCode()).toEqual('1');

    await i18next.changeLanguage('en-CA');
    expect(getDefaultCountryCallingCode()).toEqual('1');

    await i18next.changeLanguage('es-MX');
    expect(getDefaultCountryCallingCode()).toEqual('52');

    await i18next.changeLanguage('ru');
    expect(getDefaultCountryCallingCode()).toEqual('7');

    await i18next.changeLanguage('ja');
    expect(getDefaultCountryCallingCode()).toEqual('81');

    await i18next.changeLanguage('ko');
    expect(getDefaultCountryCallingCode()).toEqual('82');
  });

  it('getCountryList should sort properly', async () => {
    await i18next.changeLanguage('zh');
    const countryList = getCountryList();

    expect(countryList[0]).toEqual({
      countryCode: 'CN',
      countryCallingCode: '86',
    });

    expect(countryList[1]?.countryCallingCode).toEqual('1');
  });

  it('getCountryList should remove duplicate', async () => {
    await i18next.changeLanguage('zh');
    const countryList = getCountryList();

    expect(countryList.filter(({ countryCallingCode }) => countryCallingCode === '1')).toHaveLength(
      1
    );
    expect(countryList[0]?.countryCallingCode).toEqual('86');
  });

  it('filters the country list and falls back to the first allowed calling code', async () => {
    await i18next.changeLanguage('en');

    expect(getDefaultCountryCallingCode(['86', '852'])).toBe('86');
    expect(getDefaultCountryCode(['86', '852'])).toBe('CN');
    expect(
      getCountryList(['86', '852']).map(({ countryCallingCode }) => countryCallingCode)
    ).toEqual(['86', '852']);
  });

  it('keeps the locale default when its calling code is allowed', async () => {
    await i18next.changeLanguage('zh');

    expect(getDefaultCountryCode(['1', '86'])).toBe('CN');
    expect(getDefaultCountryCallingCode(['1', '86'])).toBe('86');
    expect(getCountryList(['1', '86']).map(({ countryCallingCode }) => countryCallingCode)).toEqual(
      ['86', '1']
    );
  });

  it('treats empty or unknown-only allowlists as unrestricted', async () => {
    await i18next.changeLanguage('en');

    expect(getCountryList([])).toEqual(getCountryList());
    expect(getCountryList(['999'])).toEqual(getCountryList());
    expect(getDefaultCountryCallingCode(['999'])).toBe('1');
  });

  it('checks whether a calling code is allowed', () => {
    expect(isAllowedCountryCallingCode('86', ['86'])).toBe(true);
    expect(isAllowedCountryCallingCode('1', ['86'])).toBe(false);
    expect(isAllowedCountryCallingCode('1')).toBe(true);
    expect(isAllowedCountryCallingCode('1', [])).toBe(true);
    expect(isAllowedCountryCallingCode('1', ['999'])).toBe(true);
  });

  it.each([
    ['en', ['86']],
    ['zh', ['1']],
    ['en-CA', ['86', '852']],
    ['zh-TW', ['1']],
    ['ru', ['44', '86']],
    ['ar', ['852', '886']],
    ['ja', ['1', '86']],
  ])(
    'keeps the default country and list within the allowlist for %s (%j)',
    async (language, allowlist) => {
      await i18next.changeLanguage(language);

      const defaultCountryCallingCode = getDefaultCountryCallingCode(allowlist);
      const countryList = getCountryList(allowlist);

      expect(allowlist).toContain(defaultCountryCallingCode);
      expect(countryList[0]?.countryCallingCode).toBe(defaultCountryCallingCode);

      for (const { countryCallingCode } of countryList) {
        expect(allowlist).toContain(countryCallingCode);
      }
    }
  );

  it('formatPhoneNumberWithCountryCallingCode', async () => {
    expect(formatPhoneNumberWithCountryCallingCode('18888888888')).toBe('+1 8888888888');
    expect(formatPhoneNumberWithCountryCallingCode('8618888888888')).toBe('+86 18888888888');
  });
});
