import { type MessagingCountries } from '@/cloud/types/messaging';

const microUsdPerCent = 10_000;

export const getLowestSmsPrice = ({
  smsAllowedCountries,
  supportedCountries,
  excludedCountries,
}: MessagingCountries): number | undefined => {
  const prices = supportedCountries
    .filter(
      ({ countryCode }) =>
        smsAllowedCountries.includes(countryCode) && !excludedCountries.includes(countryCode)
    )
    .map(({ priceMicroUsd }) => priceMicroUsd);
  return prices.length > 0 ? Math.min(...prices) : undefined;
};

export const formatMicroUsd = (amount: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 6,
  }).format(amount / 1_000_000);

/** The limit editor accepts whole cents only, so the suggested minimum is rounded up to a cent. */
export const getLimitTooLowValues = (priceMicroUsd: number) => ({
  price: formatMicroUsd(priceMicroUsd),
  minimum: formatMicroUsd(Math.ceil(priceMicroUsd / microUsdPerCent) * microUsdPerCent),
});
