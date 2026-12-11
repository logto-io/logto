import { describe, expect, it } from 'vitest';

import { ConnectorError, ConnectorErrorCodes } from './error.js';
import { HostedMessagingError, HostedMessagingErrorReason } from './hosted-messaging.js';

describe('HostedMessagingError', () => {
  it('maps every reason to UsageLimitExceeded with empty data and reason in message', () => {
    for (const reason of Object.values(HostedMessagingErrorReason)) {
      const error = new HostedMessagingError({ reason });
      expect(error).toBeInstanceOf(ConnectorError);
      expect(error).toBeInstanceOf(HostedMessagingError);
      expect(error.name).toBe('HostedMessagingError');
      expect(error.code).toBe(ConnectorErrorCodes.UsageLimitExceeded);
      expect(error.data).toBeUndefined();
      expect(error.message).toBe(reason);
      expect(String(error)).toBe(`HostedMessagingError: ${reason}`);
      expect(error.reason).toBe(reason);
      expect(error.countryCode).toBeUndefined();
      expect(error.errorDescription).toBeUndefined();
    }
  });

  it('preserves optional countryCode and errorDescription on instance without exposing them in data', () => {
    const error = new HostedMessagingError({
      reason: HostedMessagingErrorReason.CountryNotAllowed,
      countryCode: 'GB',
      errorDescription: 'Region blocked.',
    });

    expect(error.code).toBe(ConnectorErrorCodes.UsageLimitExceeded);
    expect(error.data).toBeUndefined();
    expect(error.message).toBe(HostedMessagingErrorReason.CountryNotAllowed);
    expect(error.reason).toBe(HostedMessagingErrorReason.CountryNotAllowed);
    expect(error.countryCode).toBe('GB');
    expect(error.errorDescription).toBe('Region blocked.');
  });
});
