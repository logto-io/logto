import { describe, expect, it } from 'vitest';

import { ConnectorError, ConnectorErrorCodes } from './error.js';
import { HostedMessagingError, HostedMessagingErrorReason } from './hosted-messaging.js';

describe('HostedMessagingError', () => {
  it('maps billing reasons to UsageLimitExceeded', () => {
    for (const reason of [
      HostedMessagingErrorReason.InsufficientBalance,
      HostedMessagingErrorReason.DailySpendLimitExceeded,
      HostedMessagingErrorReason.MonthlyAllowanceExceeded,
      HostedMessagingErrorReason.DailyCapExceeded,
    ]) {
      const error = new HostedMessagingError({ reason, errorDescription: 'Limit reached.' });
      expect(error).toBeInstanceOf(ConnectorError);
      expect(error).toBeInstanceOf(HostedMessagingError);
      expect(error.code).toBe(ConnectorErrorCodes.UsageLimitExceeded);
      expect(error.reason).toBe(reason);
      expect(error.data).toEqual({ reason, errorDescription: 'Limit reached.' });
    }
  });

  it('maps region reasons to InvalidRequestParameters with countryCode', () => {
    for (const reason of [
      HostedMessagingErrorReason.CountryNotAllowed,
      HostedMessagingErrorReason.CountryUnsupported,
    ]) {
      const error = new HostedMessagingError({
        reason,
        countryCode: 'GB',
        errorDescription: 'Region blocked.',
      });
      expect(error.code).toBe(ConnectorErrorCodes.InvalidRequestParameters);
      expect(error.countryCode).toBe('GB');
      expect(error.data).toEqual({
        reason,
        countryCode: 'GB',
        errorDescription: 'Region blocked.',
      });
    }
  });

  it('maps license and entitlement reasons to AuthorizationFailed', () => {
    for (const reason of [
      HostedMessagingErrorReason.LicenseInactive,
      HostedMessagingErrorReason.EntitlementRequired,
    ]) {
      const error = new HostedMessagingError({ reason });
      expect(error.code).toBe(ConnectorErrorCodes.AuthorizationFailed);
      expect(error.data).toEqual({ reason });
    }
  });
});
