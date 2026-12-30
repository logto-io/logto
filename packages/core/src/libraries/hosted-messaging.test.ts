import {
  ConnectorError,
  ConnectorErrorCodes,
  HostedMessagingError,
  HostedMessagingErrorReason,
  TemplateType,
} from '@logto/connector-kit';
import { ResponseError } from '@withtyped/client';
import nock from 'nock';

import { EnvSet } from '#src/env-set/index.js';
import { LicenseReader, install, keyPair } from '#src/license/LicenseReader.test-utils.js';
import { buildLicensePayload, signLicenseKey } from '#src/test-utils/license.js';
import { mockLogtoConfigsLibrary } from '#src/test-utils/mock-libraries.js';

const { createCloudConnectionLibrary } = await import('./cloud-connection.js');
const { mapHostedMessagingError } = await import('./hosted-messaging.js');

describe('self-hosted messaging', () => {
  afterEach(() => {
    LicenseReader.shared.invalidate();
    nock.cleanAll();
  });

  it('uses the current key and can check a pending code after a refused send', async () => {
    const jwt = await signLicenseKey(buildLicensePayload(), keyPair.privateKey);
    install(jwt);
    const client = await createCloudConnectionLibrary(mockLogtoConfigsLibrary).getMessagingClient();
    const { origin } = EnvSet.values.cloudUrlSet.endpoint;
    const to = '12025550123';
    const data = { to, type: TemplateType.SignIn, payload: { locale: 'en' } };
    nock(origin, { reqheaders: { authorization: `Bearer ${jwt}` } })
      .post('/self-hosted/api/services/sms', { data })
      .reply(200, { reference: 'pending' });
    const { reference } = await client.post('/api/services/sms', { body: { data } });

    const expired = await signLicenseKey(buildLicensePayload({ exp: 1 }), keyPair.privateKey);
    install(expired);
    LicenseReader.shared.invalidate();
    const check = { to, reference, code: '123456' };
    nock(origin, { reqheaders: { authorization: `Bearer ${expired}` } })
      .post('/self-hosted/api/services/sms', { data })
      .reply(403, { error: { reason: 'license_inactive' } })
      .post('/self-hosted/api/services/sms/verifications/check', check)
      .reply(200, { result: 'approved' });

    await expect(client.post('/api/services/sms', { body: { data } })).rejects.toMatchObject({
      name: 'HostedMessagingError',
      reason: HostedMessagingErrorReason.LicenseInactive,
    });
    await expect(
      client.post('/api/services/sms/verifications/check', { body: check })
    ).resolves.toEqual({ result: 'approved' });
  });
});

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
