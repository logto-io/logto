import { type MessagingWallet } from '@/cloud/types/messaging';

export const getAvailableSmsSpend = ({
  paidBalanceMicroUsd,
  smsDailySpendLimitMicroUsd: limit,
  smsDailySpendMicroUsd: spent,
}: MessagingWallet) =>
  limit === null ? paidBalanceMicroUsd : Math.max(0, Math.min(paidBalanceMicroUsd, limit - spent));

export const formatResetTime = (usageDate: string) => {
  const reset = new Date(`${usageDate}T00:00:00Z`);
  reset.setUTCHours(24);
  const localTime = reset.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  return reset.getTimezoneOffset() === 0 ? '00:00 UTC' : `${localTime} (00:00 UTC)`;
};

export const parseUsdCents = (value: string): number | undefined => {
  if (!/^\d+(?:\.\d{1,2})?$/.test(value)) {
    return;
  }
  const cents = Math.round(Number(value) * 100);
  return Number.isSafeInteger(cents) && Number.isSafeInteger(cents * 10_000) ? cents : undefined;
};

export const getTopUpFeeCents = (amountCents: number, fee: MessagingWallet['topUpFee']) =>
  Math.max(fee.platformFeeMinCents, Math.round((amountCents * fee.platformFeeRateBps) / 10_000));
