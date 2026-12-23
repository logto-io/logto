import {
  ConnectorError,
  ConnectorErrorCodes,
  HostedMessagingError,
  HostedMessagingErrorReason,
} from '@logto/connector-kit';
import { ResponseError } from '@withtyped/client';

import { mapHostedMessagingError } from './hosted-messaging.js';

describe('mapHostedMessagingError()', () => {
  it('maps withtyped RequestError { message, error: { reason, countryCode } } body', async () => {
    const response = new Response(
      JSON.stringify({
        message: 'Region blocked.',
        error: {
          reason: HostedMessagingErrorReason.CountryNotAllowed,
          countryCode: 'GB',
        },
      }),
      { status: 400, headers: { 'content-type': 'application/json' } }
    );

    const mapped = await mapHostedMessagingError(new ResponseError(response));

    expect(mapped).toBeInstanceOf(HostedMessagingError);
    expect(mapped).toMatchObject({
      name: 'HostedMessagingError',
      code: ConnectorErrorCodes.UsageLimitExceeded,
      reason: HostedMessagingErrorReason.CountryNotAllowed,
      countryCode: 'GB',
      errorDescription: 'Region blocked.',
      data: undefined,
    });
  });

  it('maps top-level structured reason responses', async () => {
    const response = new Response(
      JSON.stringify({
        reason: HostedMessagingErrorReason.InsufficientBalance,
        errorDescription: 'Insufficient wallet balance.',
      }),
      { status: 429, headers: { 'content-type': 'application/json' } }
    );

    const mapped = await mapHostedMessagingError(new ResponseError(response));

    expect(mapped).toBeInstanceOf(HostedMessagingError);
    expect(mapped).toMatchObject({
      code: ConnectorErrorCodes.UsageLimitExceeded,
      reason: HostedMessagingErrorReason.InsufficientBalance,
      errorDescription: 'Insufficient wallet balance.',
    });
  });

  it('maps a rejected send that is not a 429', async () => {
    const response = new Response(
      JSON.stringify({ message: 'Rejected.', error: { reason: 'send_rejected' } }),
      { status: 422, headers: { 'content-type': 'application/json' } }
    );

    const mapped = await mapHostedMessagingError(new ResponseError(response));

    expect(mapped).toBeInstanceOf(HostedMessagingError);
    expect(mapped).toMatchObject({
      code: ConnectorErrorCodes.UsageLimitExceeded,
      reason: HostedMessagingErrorReason.SendRejected,
    });
  });

  it('falls back to UsageLimitExceeded ConnectorError on plain 429 responses', async () => {
    const response = new Response(JSON.stringify({ message: 'Service usage limit reached.' }), {
      status: 429,
      headers: { 'content-type': 'application/json' },
    });

    const mapped = await mapHostedMessagingError(new ResponseError(response));

    expect(mapped).toMatchObject(new ConnectorError(ConnectorErrorCodes.UsageLimitExceeded));
  });

  it('returns other HTTP errors unchanged', async () => {
    const response = new Response(JSON.stringify({ message: 'Internal error' }), {
      status: 500,
      headers: { 'content-type': 'application/json' },
    });
    const original = new ResponseError(response);

    await expect(mapHostedMessagingError(original)).resolves.toBe(original);
  });
});
