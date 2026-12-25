import { getTermsUrl } from './use-terms-urls';

describe('getTermsUrl', () => {
  it.each([
    ['?v=a%20b~#top', '?v=a%20b~&ui_locales=zh-TW#top'],
    ['#section?x=1', '?ui_locales=zh-TW#section?x=1'],
    ['?ui_locales=fr#top', '?ui_locales=fr#top'],
    ['?ui_locales=', '?ui_locales='],
    ['?', '?ui_locales=zh-TW'],
  ])('preserves existing parameters and fragments in %s', (suffix, expected) => {
    const base = 'https://example.com/terms';
    expect(getTermsUrl(base + suffix, 'zh-TW')).toBe(base + expected);
  });

  it('keeps missing links hidden and tolerates invalid settings', () => {
    expect(getTermsUrl(null, 'en')).toBeUndefined();
    expect(getTermsUrl('', 'en')).toBeUndefined();
    expect(getTermsUrl('invalid', 'en')).toBe('invalid');
  });
});
