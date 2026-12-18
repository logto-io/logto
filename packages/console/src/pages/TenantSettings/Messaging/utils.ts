import { type MessagingWallet } from '@/cloud/types/messaging';

export const parseUsdCents = (value: string): number | undefined => {
  if (!/^\d+(?:\.\d{1,2})?$/.test(value)) {
    return;
  }
  const cents = Math.round(Number(value) * 100);
  return Number.isSafeInteger(cents) && Number.isSafeInteger(cents * 10_000) ? cents : undefined;
};

export const getTopUpFeeCents = (amountCents: number, fee: MessagingWallet['topUpFee']) =>
  Math.max(fee.platformFeeMinCents, Math.round((amountCents * fee.platformFeeRateBps) / 10_000));
