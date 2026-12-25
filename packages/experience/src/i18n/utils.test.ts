import resource from '@logto/phrases-experience';
import { ssrPlaceholder } from '@logto/schemas';

import { getPhrases } from '@/apis/settings';
import { searchKeys } from '@/shared/utils/search-parameters';

import { getI18nResource } from './utils';

jest.mock('@/apis/settings', () => ({
  getPhrases: jest.fn(),
}));

const getPhrasesMock = getPhrases as jest.Mock;

const setLogtoSsr = (value: typeof logtoSsr) => {
  // eslint-disable-next-line @silverhand/fp/no-mutation -- tests stage the SSR global
  window.logtoSsr = value;
};

/** Only the branches `getI18nResource` reads; the rest of the payload is irrelevant here. */
const buildSsrData = (lng: string, uiLocales?: string) =>
  ({
    signInExperience: { uiLocales },
    phrases: { lng, data: resource.en },
  }) as unknown as typeof logtoSsr;

describe('getI18nResource SSR phrases matching', () => {
  beforeEach(() => {
    getPhrasesMock.mockResolvedValue({
      json: async () => resource.en,
      headers: new Headers({ 'Content-Language': 'en' }),
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
    setLogtoSsr(ssrPlaceholder);
    sessionStorage.clear();
  });

  it('should use the SSR phrases in the requested language', async () => {
    sessionStorage.setItem(searchKeys.uiLocales, 'de');
    setLogtoSsr(buildSsrData('de', 'de'));

    await expect(getI18nResource()).resolves.toHaveProperty('lng', 'de');
    expect(getPhrasesMock).not.toHaveBeenCalled();
  });

  it('should use the SSR phrases when no language is requested', async () => {
    setLogtoSsr(buildSsrData('fr'));

    await expect(getI18nResource()).resolves.toHaveProperty('lng', 'fr');
    expect(getPhrasesMock).not.toHaveBeenCalled();
  });

  it('should refetch when the SSR language was requested by a flow in another tab', async () => {
    setLogtoSsr(buildSsrData('de', 'de'));

    await expect(getI18nResource()).resolves.toHaveProperty('lng', 'en');
    expect(getPhrasesMock).toHaveBeenCalledTimes(1);
  });
});
