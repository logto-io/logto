import en from '@logto/phrases-experience/lib/locales/en';
import type { Translation } from '@logto/schemas';

export const flattenTranslation = (
  translation: Translation,
  keyPrefix = ''
): Record<string, string> =>
  Object.keys(translation).reduce((result, key) => {
    const prefix = keyPrefix ? `${keyPrefix}.` : keyPrefix;
    const unwrappedKey = `${prefix}${key}`;
    const unwrapped = translation[key];

    return unwrapped === undefined
      ? result
      : {
          ...result,
          ...(typeof unwrapped === 'string'
            ? { [unwrappedKey]: unwrapped }
            : flattenTranslation(unwrapped, unwrappedKey)),
        };
  }, {});

const emptyTranslation = (translation: Translation): Translation =>
  Object.entries(translation).reduce((result, [key, value]) => {
    return typeof value === 'string'
      ? { ...result, [key]: '' }
      : {
          ...result,
          [key]: emptyTranslation(value),
        };
  }, {});

export const createEmptyUiTranslation = () => emptyTranslation(en.translation);

/**
 * Drop the phrases that do not match the structure of `source`, such as the keys removed or turned
 * into a group by a Logto upgrade. The editor does not list them, and the API rejects the whole
 * translation if any of them is present.
 */
export const omitStalePhrases = (translation: Translation, source: Translation): Translation =>
  Object.entries(translation).reduce((result, [key, value]) => {
    const sourceValue = source[key];

    if (typeof value === 'string' && typeof sourceValue === 'string') {
      return { ...result, [key]: value };
    }

    if (typeof value === 'object' && typeof sourceValue === 'object') {
      return { ...result, [key]: omitStalePhrases(value, sourceValue) };
    }

    return result;
  }, {});
