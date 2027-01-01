import { builtInLanguages } from '@logto/phrases-experience';
import { format } from 'date-fns';

import { getDateFnsLocale } from './date';

const englishLocale = getDateFnsLocale('en');

describe('getDateFnsLocale', () => {
  it('should format dates in Czech', () => {
    expect(format(new Date(2025, 11, 24), 'PPP', { locale: getDateFnsLocale('cs') })).toBe(
      '24. prosince 2025'
    );
  });

  it.each(builtInLanguages.filter((language) => language !== 'en'))(
    'should not fall back to English for the built-in language %s',
    (language) => {
      expect(getDateFnsLocale(language)).not.toBe(englishLocale);
    }
  );

  it('should fall back to English for an unknown language', () => {
    expect(getDateFnsLocale('unknown')).toBe(englishLocale);
  });
});
