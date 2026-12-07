import { type Nullable } from '@silverhand/essentials';

import { ConnectorError, ConnectorErrorCodes } from './error.js';
import {
  type EmailServiceBranding,
  type SendMessageData,
  type SendMessagePayload,
} from './passwordless.js';

export type HostedMessagingChannel = 'email' | 'sms';

export type HostedMessagingSendEmailData = SendMessageData & {
  payload: SendMessagePayload & EmailServiceBranding;
};

export type HostedMessagingSendSmsData = SendMessageData & {
  payload: SendMessagePayload & {
    brandName?: string;
  };
};

export type HostedMessagingGetUsageOptions = {
  channel?: HostedMessagingChannel;
  startFrom?: Date;
};

export type HostedMessagingEmailUsage = {
  /** Number of emails sent in the requested window or current period. */
  count: number;
  /** Monthly included email allowance (`null` when unmetered). */
  allowance?: Nullable<number>;
  /** Number of emails sent beyond the monthly allowance in the current period. */
  overageCount?: number;
  /** Total overage cost accrued in the current period in micro-USD. */
  overageCostMicroUsd?: number;
  /** Per-email overage unit rate in micro-USD. */
  overageRateMicroUsd?: number;
};

export type HostedMessagingSmsUsage = {
  /** Whether built-in SMS sending is eligible for this owner. */
  isEligible?: boolean;
  /** ISO 3166-1 alpha-2 country codes allowed for SMS delivery. */
  allowedCountries?: string[];
};

export type HostedMessagingWalletSummary = {
  /** Current prepaid credit balance in integer micro-USD (`1 USD = 1_000_000`). */
  paidBalanceMicroUsd: number;
  /** SMS spend in the current UTC day in micro-USD. */
  smsDailySpendMicroUsd?: number;
  /** SMS daily spend cap in micro-USD (`null` when disabled). */
  smsDailySpendLimitMicroUsd?: Nullable<number>;
  /** Email overage spend in the current UTC day in micro-USD. */
  emailDailySpendMicroUsd?: number;
  /** Email overage daily spend cap in micro-USD (`null` when disabled). */
  emailDailySpendLimitMicroUsd?: Nullable<number>;
};

export type HostedMessagingUsage = {
  email?: HostedMessagingEmailUsage;
  sms?: HostedMessagingSmsUsage;
  wallet?: HostedMessagingWalletSummary;
};

/**
 * Transport-agnostic client for Logto's hosted Email and SMS services.
 * Implemented by Core for both Cloud tenant M2M gateways and Self-hosted license gateways.
 */
export type HostedMessagingClient = {
  sendEmail: (data: HostedMessagingSendEmailData) => Promise<void>;
  sendSms: (data: HostedMessagingSendSmsData) => Promise<void>;
  getUsage: (options?: HostedMessagingGetUsageOptions) => Promise<HostedMessagingUsage>;
};

export type GetHostedMessagingClient = () => Promise<HostedMessagingClient>;

export enum HostedMessagingErrorReason {
  InsufficientBalance = 'insufficient_balance',
  DailySpendLimitExceeded = 'daily_spend_limit_exceeded',
  MonthlyAllowanceExceeded = 'monthly_allowance_exceeded',
  DailyCapExceeded = 'daily_cap_exceeded',
  CountryNotAllowed = 'country_not_allowed',
  CountryUnsupported = 'country_unsupported',
  LicenseInactive = 'license_inactive',
  EntitlementRequired = 'entitlement_required',
}

export type HostedMessagingErrorData = {
  reason: HostedMessagingErrorReason;
  errorDescription?: string;
  countryCode?: string;
};

const getConnectorErrorCode = (reason: HostedMessagingErrorReason): ConnectorErrorCodes => {
  switch (reason) {
    case HostedMessagingErrorReason.InsufficientBalance:
    case HostedMessagingErrorReason.DailySpendLimitExceeded:
    case HostedMessagingErrorReason.MonthlyAllowanceExceeded:
    case HostedMessagingErrorReason.DailyCapExceeded: {
      return ConnectorErrorCodes.UsageLimitExceeded;
    }

    case HostedMessagingErrorReason.CountryNotAllowed:
    case HostedMessagingErrorReason.CountryUnsupported: {
      return ConnectorErrorCodes.InvalidRequestParameters;
    }

    case HostedMessagingErrorReason.LicenseInactive:
    case HostedMessagingErrorReason.EntitlementRequired: {
      return ConnectorErrorCodes.AuthorizationFailed;
    }
  }
};

/**
 * Structured connector error for hosted messaging failures. Preserves existing
 * {@link ConnectorErrorCodes} mappings (429 for usage/billing limits, 400 for region rejections,
 * 401 for license/entitlement rejections) while carrying a machine-readable reason in `data`.
 */
export class HostedMessagingError extends ConnectorError {
  public readonly reason: HostedMessagingErrorReason;
  public readonly countryCode?: string;
  public readonly errorDescription?: string;

  constructor({ reason, errorDescription, countryCode }: HostedMessagingErrorData) {
    super(getConnectorErrorCode(reason), {
      reason,
      ...(errorDescription !== undefined && { errorDescription }),
      ...(countryCode !== undefined && { countryCode }),
    });
    this.name = 'HostedMessagingError';
    this.reason = reason;
    this.errorDescription = errorDescription;
    this.countryCode = countryCode;
  }
}
