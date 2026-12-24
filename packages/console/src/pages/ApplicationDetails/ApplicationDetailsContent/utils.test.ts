import { ApplicationType } from '@logto/schemas';

import {
  applicationFormDataParser,
  getGrantTtlNoticeKey,
  parseOptionalGrantTtlInput,
  shouldShowProviderTokenAccessTab,
} from './utils';

describe('provider token access tab visibility', () => {
  it.each([
    [ApplicationType.MachineToMachine, false, true],
    [ApplicationType.MachineToMachine, true, false],
    [ApplicationType.SPA, false, false],
    [ApplicationType.Traditional, false, false],
    [ApplicationType.Native, false, false],
    [ApplicationType.Protected, false, false],
  ] as const)('app type %s, third-party %s => %s', (type, isThirdParty, expected) => {
    expect(shouldShowProviderTokenAccessTab({ type, isThirdParty })).toBe(expected);
  });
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

  it('omits saved grantTtlInDays when dev features are disabled', () => {
    const formData = applicationFormDataParser.fromResponse({
      ...baseResponse,
      customClientMetadata: {
        grantTtlInDays: 7,
        refreshTokenTtlInDays: 30,
      },
    });
    const payload = applicationFormDataParser.toRequestPayload(formData, {
      isDevFeaturesEnabled: false,
    });
    const serialized = JSON.parse(JSON.stringify(payload)) as {
      customClientMetadata?: Record<string, unknown>;
    };

    expect(serialized.customClientMetadata).not.toHaveProperty('grantTtlInDays');
    expect(serialized.customClientMetadata?.refreshTokenTtlInDays).toBe(30);
  });
});

describe('parseOptionalGrantTtlInput()', () => {
  it.each([undefined, null, '', '   '])(
    'maps empty or nullish input %p to undefined',
    (rawValue) => {
      expect(parseOptionalGrantTtlInput(rawValue)).toBeUndefined();
    }
  );

  it('parses decimal integer strings and preserves numeric inputs', () => {
    expect(parseOptionalGrantTtlInput('30')).toBe(30);
    expect(parseOptionalGrantTtlInput(' 180 ')).toBe(180);
    expect(parseOptionalGrantTtlInput('-1')).toBe(-1);
    expect(parseOptionalGrantTtlInput(0)).toBe(0);
  });

  it.each(['3.5', '1e2', '0x10', 'abc'])('returns NaN for non-integer string %p', (rawValue) => {
    expect(parseOptionalGrantTtlInput(rawValue)).toBeNaN();
  });
});

describe('getGrantTtlNoticeKey()', () => {
  it('returns undefined when grantTtlInDays is unset or invalid', () => {
    expect(
      getGrantTtlNoticeKey({
        applicationType: ApplicationType.SPA,
        grantTtlInDays: undefined,
        refreshTokenTtlInDays: 14,
        rotateRefreshToken: true,
      })
    ).toBeUndefined();

    for (const invalid of [0, -1, 366, 3.5, '1e2', '0x10', Number.NaN]) {
      expect(
        getGrantTtlNoticeKey({
          applicationType: ApplicationType.SPA,
          grantTtlInDays: invalid,
          refreshTokenTtlInDays: 14,
          rotateRefreshToken: true,
        })
      ).toBeUndefined();
    }
  });

  it('falls back to default refresh token TTL only when refreshTokenTtlInDays is undefined', () => {
    expect(
      getGrantTtlNoticeKey({
        applicationType: ApplicationType.SPA,
        grantTtlInDays: 7,
        refreshTokenTtlInDays: undefined,
        rotateRefreshToken: true,
      })
    ).toBe('application_details.grant_ttl_less_than_refresh_token_ttl');
  });

  it('returns undefined when refreshTokenTtlInDays is invalid', () => {
    for (const invalid of [0, -1, 181, 1.5, '', '   ', 'abc', Number.NaN, null]) {
      expect(
        getGrantTtlNoticeKey({
          applicationType: ApplicationType.SPA,
          grantTtlInDays: 7,
          refreshTokenTtlInDays: invalid,
          rotateRefreshToken: true,
        })
      ).toBeUndefined();
    }
  });

  it('returns the SPA notice when grantTtlInDays exceeds refreshTokenTtlInDays on SPA', () => {
    expect(
      getGrantTtlNoticeKey({
        applicationType: ApplicationType.SPA,
        grantTtlInDays: 30,
        refreshTokenTtlInDays: 14,
        rotateRefreshToken: true,
      })
    ).toBe('application_details.grant_ttl_greater_than_refresh_token_ttl_spa');
  });

  it('returns the rotation-disabled notice when rotation is off and grantTtlInDays is greater', () => {
    for (const applicationType of [
      ApplicationType.Traditional,
      ApplicationType.Native,
      ApplicationType.SPA,
    ]) {
      expect(
        getGrantTtlNoticeKey({
          applicationType,
          grantTtlInDays: 30,
          refreshTokenTtlInDays: 14,
          rotateRefreshToken: false,
        })
      ).toBe('application_details.grant_ttl_greater_than_refresh_token_ttl_no_rotation');
    }
  });

  it('returns undefined for rotating Traditional/Native apps when grantTtlInDays is greater', () => {
    for (const applicationType of [ApplicationType.Traditional, ApplicationType.Native]) {
      expect(
        getGrantTtlNoticeKey({
          applicationType,
          grantTtlInDays: 30,
          refreshTokenTtlInDays: 14,
          rotateRefreshToken: true,
        })
      ).toBeUndefined();
    }
  });

  it('returns the capped notice when grantTtlInDays is less than refreshTokenTtlInDays', () => {
    expect(
      getGrantTtlNoticeKey({
        applicationType: ApplicationType.Traditional,
        grantTtlInDays: 7,
        refreshTokenTtlInDays: 14,
        rotateRefreshToken: true,
      })
    ).toBe('application_details.grant_ttl_less_than_refresh_token_ttl');
  });

  it('returns undefined when grantTtlInDays equals refreshTokenTtlInDays', () => {
    expect(
      getGrantTtlNoticeKey({
        applicationType: ApplicationType.SPA,
        grantTtlInDays: 14,
        refreshTokenTtlInDays: 14,
        rotateRefreshToken: true,
      })
    ).toBeUndefined();
  });
});
