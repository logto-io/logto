import { HostedMessagingErrorReason } from '@logto/connector-kit';
import { phoneInputRegEx } from '@logto/core-kit';
import { PhoneNumberParser } from '@logto/shared/universal';
import { trySafe } from '@silverhand/essentials';
import { createContext } from 'react';

import { type MessagingCountries, type MessagingWallet } from '@/cloud/types/messaging';
import { getLowestSmsPrice } from '@/utils/messaging';

/** The unsaved country selection on the connector details page, if any. */
export const DraftSmsCountriesContext = createContext<string[] | undefined>(undefined);

export const getDestination = (input: string) => {
  const parsed = phoneInputRegEx.test(input) && trySafe(() => PhoneNumberParser.parse(input));
  if (parsed && parsed.isValid() && parsed.country) {
    return { phone: parsed.number.slice(1), countryCode: parsed.country };
  }
};

export const getSmsBlocker = (
  countries: MessagingCountries,
  wallet: Pick<
    MessagingWallet,
    'paidBalanceMicroUsd' | 'smsDailySpendMicroUsd' | 'smsDailySpendLimitMicroUsd'
  >,
  countryCode?: string,
  draftAllowedCountries = countries.smsAllowedCountries
) => {
  const { smsAllowedCountries, supportedCountries } = countries;
  const rate = supportedCountries.find((item) => item.countryCode === countryCode);
  if (countryCode && !rate) {
    return 'unsupported';
  }
  if (
    countryCode &&
    draftAllowedCountries.includes(countryCode) !== smsAllowedCountries.includes(countryCode)
  ) {
    return 'unsaved';
  }
  if (countryCode && !smsAllowedCountries.includes(countryCode)) {
    return 'disabled';
  }
  const price = rate?.priceMicroUsd ?? getLowestSmsPrice(countries);
  if (price === undefined) {
    return 'no_countries';
  }
  const {
    smsDailySpendLimitMicroUsd: limit,
    smsDailySpendMicroUsd: spent,
    paidBalanceMicroUsd,
  } = wallet;
  if (limit === 0) {
    return 'paused';
  }
  if (limit !== null && price > limit) {
    return 'limit_too_low';
  }
  if (limit !== null && price > limit - spent) {
    return 'limit';
  }
  if (price > paidBalanceMicroUsd) {
    return 'balance';
  }
};

export const getServerBlocker = (reason: unknown) => {
  switch (reason) {
    case HostedMessagingErrorReason.CountryNotAllowed: {
      return 'disabled';
    }
    case HostedMessagingErrorReason.CountryUnsupported: {
      return 'unsupported';
    }
    case HostedMessagingErrorReason.DailySpendLimitExceeded: {
      return 'limit';
    }
    case HostedMessagingErrorReason.InsufficientBalance: {
      return 'balance';
    }
    case HostedMessagingErrorReason.EntitlementRequired: {
      return 'plan';
    }
    case HostedMessagingErrorReason.SendRejected: {
      return 'rejected';
    }
    default:
  }
};
