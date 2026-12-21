import en from '@logto/phrases-experience/lib/locales/en';

import type { EnvTestUtils } from '@/test-utils/env';

import { hiddenLocalePhraseGroups } from './constants';
import { omitStalePhrases } from './utils';

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);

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

  it('drops keys that changed between a phrase and a group', () => {
    expect(
      omitStalePhrases(
        {
          phrase_to_group: 'Stale',
          group_to_phrase: { key: 'Stale' },
          unchanged: 'Custom',
        },
        {
          phrase_to_group: { key: 'Source' },
          group_to_phrase: 'Source',
          unchanged: 'Source',
        }
      )
    ).toEqual({ unchanged: 'Custom' });
  });

  it('keeps phrases that are hidden in the editor', () => {
    expect(hiddenLocalePhraseGroups).toContain('development_tenant');

    const translation = { development_tenant: { notification: 'Custom notification' } };

    expect(omitStalePhrases(translation, en.translation)).toEqual(translation);
  });
});
