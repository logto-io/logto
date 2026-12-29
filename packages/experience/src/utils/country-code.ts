import { PhoneNumberParser, isKnownCountryCallingCode } from '@logto/shared/universal';
import i18next from 'i18next';
import type { CountryCode, CountryCallingCode } from 'libphonenumber-js/mobile';
import { getCountries, getCountryCallingCode } from 'libphonenumber-js/mobile';

export const fallbackCountryCode = 'US';

/**
 * Default countries for languages whose code is not the code of a country where the language is
 * mainly spoken, e.g. `ar` is Arabic, but `AR` is Argentina. The countries follow the CLDR likely
 * subtags.
 */
export const countryCallingCodeMap: Record<string, CountryCode> = {
  ar: 'EG',
  cs: 'CZ',
  en: 'US',
  ja: 'JP',
  ko: 'KR',
  sv: 'SE',
  zh: 'CN',
};

export const isValidCountryCode = (countryCode: string): countryCode is CountryCode => {
  try {
    // Use getCountryCallingCode method to guard the input's value is in CountryCode union type, if type not match exceptions are expected
    // eslint-disable-next-line no-restricted-syntax
    getCountryCallingCode(countryCode as CountryCode);

    return true;
  } catch {
    return false;
  }
};

const getLocaleDefaultCountryCode = (): CountryCode => {
  const { language } = i18next;

  // Extract the country code from language tag suffix
  const [languageCode, countryCode] = language.split('-');

  if (countryCode && isValidCountryCode(countryCode)) {
    return countryCode;
  }

  const mappedCountryCode = languageCode && countryCallingCodeMap[languageCode];

  if (mappedCountryCode) {
    return mappedCountryCode;
  }

  const upperCaseLanguageCode = languageCode?.toUpperCase();

  if (upperCaseLanguageCode && isValidCountryCode(upperCaseLanguageCode)) {
    return upperCaseLanguageCode;
  }

  return fallbackCountryCode;
};

const getValidAllowedCallingCodes = (allowedCountryCallingCodes?: readonly string[]) => {
  if (!allowedCountryCallingCodes?.length) {
    return [];
  }

  return [...new Set(allowedCountryCallingCodes.filter((code) => isKnownCountryCallingCode(code)))];
};

export const isAllowedCountryCallingCode = (
  countryCallingCode: string,
  allowedCountryCallingCodes?: readonly string[]
) => {
  const allowedCallingCodes = getValidAllowedCallingCodes(allowedCountryCallingCodes);

  return allowedCallingCodes.length === 0 || allowedCallingCodes.includes(countryCallingCode);
};

export const getDefaultCountryCode = (
  allowedCountryCallingCodes?: readonly string[]
): CountryCode => {
  const localeDefaultCountryCode = getLocaleDefaultCountryCode();
  const allowedCallingCodes = getValidAllowedCallingCodes(allowedCountryCallingCodes);

  if (allowedCallingCodes.length === 0) {
    return localeDefaultCountryCode;
  }

  // Prefer the locale default only when its calling code is allowed; otherwise fall back to the
  // first configured calling code (using the fallback country for the shared +1 calling code).
  if (allowedCallingCodes.includes(getCountryCallingCode(localeDefaultCountryCode))) {
    return localeDefaultCountryCode;
  }

  const [firstAllowedCallingCode] = allowedCallingCodes;

  if (!firstAllowedCallingCode) {
    return localeDefaultCountryCode;
  }

  if (firstAllowedCallingCode === getCountryCallingCode(fallbackCountryCode)) {
    return fallbackCountryCode;
  }

  return (
    getCountries().find((country) => getCountryCallingCode(country) === firstAllowedCallingCode) ??
    localeDefaultCountryCode
  );
};

export const getDefaultCountryCallingCode = (allowedCountryCallingCodes?: readonly string[]) =>
  getCountryCallingCode(getDefaultCountryCode(allowedCountryCallingCodes));

/**
 * Provide Country Code Options
 */
export type CountryMetaData = {
  countryCode: CountryCode;
  countryCallingCode: CountryCallingCode;
};

export const getCountryList = (
  allowedCountryCallingCodes?: readonly string[]
): CountryMetaData[] => {
  const allowedCallingCodes = getValidAllowedCallingCodes(allowedCountryCallingCodes);
  const allowedCallingCodeSet =
    allowedCallingCodes.length > 0 ? new Set<string>(allowedCallingCodes) : undefined;
  const defaultCountryCode = getDefaultCountryCode(allowedCallingCodes);
  const defaultCountryCallingCode = getCountryCallingCode(defaultCountryCode);

  const countryList = getCountries()
    .map((code) => ({
      countryCode: code,
      countryCallingCode: getCountryCallingCode(code),
    }))
    .filter(
      ({ countryCallingCode }) =>
        !allowedCallingCodeSet?.size || allowedCallingCodeSet.has(countryCallingCode)
    )
    // Filter the detected default countryCode & duplicates
    .filter(({ countryCallingCode }, index, self) => {
      if (countryCallingCode === defaultCountryCallingCode) {
        return false;
      }

      return (
        self.findIndex((element) => element.countryCallingCode === countryCallingCode) === index
      );
    })
    .slice()
    // Sort by countryCallingCode
    .sort((previous, next) => (next.countryCallingCode > previous.countryCallingCode ? -1 : 1));

  return [
    {
      countryCode: defaultCountryCode,
      countryCallingCode: defaultCountryCallingCode,
    },
    ...countryList,
  ];
};

export const formatPhoneNumberWithCountryCallingCode = (number: string) => {
  try {
    const phoneNumber = PhoneNumberParser.parse(number);

    return `+${phoneNumber.countryCallingCode} ${phoneNumber.nationalNumber}`;
  } catch {
    return number;
  }
};

export const parsePhoneNumber = (value: string) => {
  try {
    const phoneNumber = PhoneNumberParser.parse(value);

    return {
      countryCallingCode: phoneNumber.countryCallingCode,
      nationalNumber: phoneNumber.nationalNumber,
    };
  } catch {}
};
