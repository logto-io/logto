import { type MessagingWallet } from '@/cloud/types/messaging';

export const formatMicroUsd = (amount: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 6,
  }).format(amount / 1_000_000);

export const parseUsdCents = (value: string): number | undefined => {
  if (!/^\d+(?:\.\d{1,2})?$/.test(value)) {
    return;
  }
  const cents = Math.round(Number(value) * 100);
  return Number.isSafeInteger(cents) && Number.isSafeInteger(cents * 10_000) ? cents : undefined;
};

export const getTopUpFeeCents = (amountCents: number, fee: MessagingWallet['topUpFee']) =>
  Math.max(fee.platformFeeMinCents, Math.round((amountCents * fee.platformFeeRateBps) / 10_000));
