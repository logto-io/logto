import { type Nullable } from '@silverhand/essentials';

// Mirrors cloud PRs #2415 and #2416 until their routers are published in @logto/cloud.
export type MessagingWallet = {
  hasOwnBillingCustomer: boolean;
  paidBalanceMicroUsd: number;
  smsDailySpendMicroUsd: number;
  smsDailySpendLimitMicroUsd: Nullable<number>;
  emailDailySpendMicroUsd: number;
  emailDailySpendLimitMicroUsd: Nullable<number>;
  usageDate: string;
  topUpFee: {
    topUpMinAmountCents: number;
    topUpMaxAmountCents: number;
    platformFeeRateBps: number;
    platformFeeMinCents: number;
  };
};

export type MessagingCountries = {
  smsAllowedCountries: string[];
  supportedCountries: Array<{ countryCode: string; priceMicroUsd: number }>;
  excludedCountries: string[];
};

type MessagingLog = {
  id: string;
  channel: 'sms' | 'email';
  templateType: string;
  recipient: string;
  countryCode: Nullable<string>;
  status: 'sent' | 'failed';
  providerName: Nullable<string>;
  providerMessageId: Nullable<string>;
  paidCostMicroUsd: number;
  errorMessage: Nullable<string>;
  createdAt: string;
};

export type MessagingLogs = {
  logs: MessagingLog[];
  totalCount: number;
  isTotalCountCapped: boolean;
};

type WalletLedgerEntry = {
  id: string;
  type: 'top_up' | 'refund' | 'manual_adjustment' | 'usage';
  stripeCheckoutSessionId: Nullable<string>;
  amountMicroUsd: number;
  feeMicroUsd: number;
  createdAt: string;
};

export type WalletLedger = { entries: WalletLedgerEntry[]; totalCount: number };

export type TopUpCheckout = {
  sessionId: string;
  redirectUri: Nullable<string>;
  creditAmountMicroUsd: number;
  feeMicroUsd: number;
  totalAmountCents: number;
};
