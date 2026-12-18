import { ApplicationType } from '@logto/schemas';

import { applicationFormDataParser, shouldShowProviderTokenAccessTab } from './utils';

jest.mock('@/consts/env', () => ({ isDevFeaturesEnabled: true }));

describe('provider token access tab visibility', () => {
  it.each([
    [ApplicationType.MachineToMachine, false, true, true],
    [ApplicationType.MachineToMachine, true, true, false],
    [ApplicationType.MachineToMachine, false, false, false],
    [ApplicationType.SPA, false, true, false],
  ] as const)(
    'app type %s, third-party %s, dev features %s => %s',
    (type, isThirdParty, enabled, expected) => {
      expect(shouldShowProviderTokenAccessTab({ type, isThirdParty }, enabled)).toBe(expected);
    }
  );
});

describe('application redirect URI request mapping', () => {
  it.each([
    'https://example.com/callback/%E4%B8%AD%E6%96%87',
    'https://example.com/callback?next=a%26b%3Dc',
    'https://example.com/a%2Fb',
    'https://example.com/中文',
    'myapp://callback/%25',
    'https://example.com/100%',
  ])('preserves the exact redirect URI %s', (uri) => {
    const payload = applicationFormDataParser.toRequestPayload({
      name: 'Test app',
      oidcClientMetadata: {
        redirectUris: [uri],
        postLogoutRedirectUris: [uri],
      },
    });

    expect(payload.oidcClientMetadata?.redirectUris).toEqual([uri]);
    expect(payload.oidcClientMetadata?.postLogoutRedirectUris).toEqual([uri]);
  });

  it('still filters empty redirect URI rows', () => {
    const uri = 'https://example.com/callback';
    const payload = applicationFormDataParser.toRequestPayload({
      name: 'Test app',
      oidcClientMetadata: {
        redirectUris: ['', uri, ''],
        postLogoutRedirectUris: ['', uri],
      },
    });

    expect(payload.oidcClientMetadata?.redirectUris).toEqual([uri]);
    expect(payload.oidcClientMetadata?.postLogoutRedirectUris).toEqual([uri]);
  });

  it('allows unset redirect URI lists', () => {
    const payload = applicationFormDataParser.toRequestPayload({ name: 'Test app' });
    expect(payload.oidcClientMetadata?.redirectUris).toBeUndefined();
    expect(payload.oidcClientMetadata?.postLogoutRedirectUris).toBeUndefined();
  });
});

const mapCorsAllowedOrigins = (corsAllowedOrigins?: string[]) =>
  applicationFormDataParser.toRequestPayload({
    name: 'Test app',
    customClientMetadata: { corsAllowedOrigins },
  }).customClientMetadata?.corsAllowedOrigins;

describe('application CORS allowed origin request mapping', () => {
  it.each([
    ['https://example.com/', 'https://example.com'],
    ['https://example.com///', 'https://example.com'],
    ['http://localhost:3000/', 'http://localhost:3000'],
    ['chrome-extension://abcdefg/', 'chrome-extension://abcdefg'],
  ])('removes trailing slashes from %s', (origin, expected) => {
    expect(mapCorsAllowedOrigins([origin])).toEqual([expected]);
  });

  it.each(['https://%E4%B8%AD%E6%96%87.com', 'https://example.com%3A3000'])(
    'does not decode %s',
    (origin) => {
      expect(mapCorsAllowedOrigins([origin])).toEqual([origin]);
    }
  );

  it('does not throw on a literal percent sign', () => {
    expect(mapCorsAllowedOrigins(['https://example.com/100%'])).toEqual([
      'https://example.com/100%',
    ]);
  });

  it('still filters empty rows', () => {
    expect(mapCorsAllowedOrigins(['', 'https://example.com', ''])).toEqual(['https://example.com']);
  });

  it('allows an unset list', () => {
    expect(mapCorsAllowedOrigins()).toBeUndefined();
  });
});

describe('application grantTtlInDays form serialization', () => {
  const baseResponse = {
    tenantId: 'default',
    id: 'app-id',
    name: 'Test app',
    secret: 'secret',
    description: null,
    type: ApplicationType.SPA,
    oidcClientMetadata: { redirectUris: [], postLogoutRedirectUris: [] },
    customClientMetadata: {},
    protectedAppMetadata: null,
    customData: {},
    isThirdParty: false,
    appLevelAccessControlEnabled: false,
    createdAt: 0,
    isAdmin: false,
  };

  it('omits grantTtlInDays from PATCH payload when unset', () => {
    const formData = applicationFormDataParser.fromResponse(baseResponse);
    const payload = applicationFormDataParser.toRequestPayload(formData);
    const serialized = JSON.parse(JSON.stringify(payload)) as {
      customClientMetadata?: Record<string, unknown>;
    };

    expect(formData.customClientMetadata?.grantTtlInDays).toBeUndefined();
    expect(serialized.customClientMetadata).not.toHaveProperty('grantTtlInDays');
  });

  it('preserves explicit grantTtlInDays and omits it when cleared to undefined', () => {
    const formData = applicationFormDataParser.fromResponse({
      ...baseResponse,
      customClientMetadata: { grantTtlInDays: 30 },
    });

    expect(
      applicationFormDataParser.toRequestPayload(formData).customClientMetadata?.grantTtlInDays
    ).toBe(30);

    const clearedPayload = applicationFormDataParser.toRequestPayload({
      ...formData,
      customClientMetadata: {
        ...formData.customClientMetadata,
        grantTtlInDays: undefined,
      },
    });
    const serialized = JSON.parse(JSON.stringify(clearedPayload)) as {
      customClientMetadata?: Record<string, unknown>;
    };

    expect(serialized.customClientMetadata).not.toHaveProperty('grantTtlInDays');
  });
});
