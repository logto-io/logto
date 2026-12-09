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
};

export type HostedMessagingUsage = {
  email?: HostedMessagingEmailUsage;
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

/**
 * Structured connector error for hosted messaging failures. Maps every reason to
 * {@link ConnectorErrorCodes.UsageLimitExceeded} (429) without populating `data`, keeping end-user
 * flows on the existing usage-limit fallback without exposing billing, region, or license internals.
 * Sets `message` to `reason` for audit logs and preserves `reason`, `countryCode`, and
 * `errorDescription` on the instance for connector testing routes.
 */
export class HostedMessagingError extends ConnectorError {
  public readonly reason: HostedMessagingErrorReason;
  public readonly countryCode?: string;
  public readonly errorDescription?: string;

  constructor({ reason, errorDescription, countryCode }: HostedMessagingErrorData) {
    super(ConnectorErrorCodes.UsageLimitExceeded);
    this.name = 'HostedMessagingError';
    this.message = reason;
    this.reason = reason;
    this.errorDescription = errorDescription;
    this.countryCode = countryCode;
  }
}
