import en from '@logto/phrases-experience/lib/locales/en';

import { hiddenLocalePhraseGroups } from './constants';
import { omitStalePhrases } from './utils';

describe('omitStalePhrases', () => {
  it('drops nested and top-level keys that are absent from the source', () => {
    expect(
      omitStalePhrases(
        {
          profile: {
            fullName: 'Stale',
            nickname: 'Custom nickname',
            address: { formatted: 'Custom address', planet: 'Stale' },
          },
          removed_group: { key: 'Stale' },
        },
        en.translation
      )
    ).toEqual({
      profile: { nickname: 'Custom nickname', address: { formatted: 'Custom address' } },
    });
  });

  it('keeps phrases that are hidden in the editor', () => {
    expect(hiddenLocalePhraseGroups).toContain('development_tenant');

    const translation = { development_tenant: { notification: 'Custom notification' } };

    expect(omitStalePhrases(translation, en.translation)).toEqual(translation);
  });
});
