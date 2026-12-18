/* eslint-disable max-lines -- The OIDC utility cases share the mocks set up in this file. */
import {
  ApplicationType,
  AuthenticationContextMode,
  CustomClientMetadataKey,
  defaultGrantTtlInDays,
  FirstScreen,
  GrantType,
  inSeconds,
  InteractionMode,
  LogtoAcr,
  Theme,
  demoAppApplicationId,
} from '@logto/schemas';

import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { mockEnvSet } from '#src/test-utils/env-set.js';

import {
  isOriginAllowed,
  buildOidcClientMetadata,
  getConstantClientMetadata,
  getGrantTtlInSeconds,
  validateCustomClientMetadata,
  buildLoginPromptUrl,
  parseSharedExperienceParams,
} from './utils.js';

describe('getConstantClientMetadata()', () => {
  it('requires auth_time only for SAML clients', () => {
    expect(getConstantClientMetadata(mockEnvSet, ApplicationType.SAML).require_auth_time).toBe(
      true
    );
    expect(
      getConstantClientMetadata(mockEnvSet, ApplicationType.Traditional).require_auth_time
    ).toBeUndefined();
  });

  it('should return correct metadata for SPA', () => {
    expect(getConstantClientMetadata(mockEnvSet, ApplicationType.SPA)).toMatchObject({
      application_type: 'web',
      grant_types: [GrantType.AuthorizationCode, GrantType.RefreshToken],
      token_endpoint_auth_method: 'none',
    });
  });

  it('should return correct metadata for Native', () => {
    expect(getConstantClientMetadata(mockEnvSet, ApplicationType.Native)).toMatchObject({
      application_type: 'native',
      grant_types: [GrantType.AuthorizationCode, GrantType.RefreshToken],
      token_endpoint_auth_method: 'none',
    });
  });

  it('should return correct metadata for Traditional', () => {
    expect(getConstantClientMetadata(mockEnvSet, ApplicationType.Traditional)).toMatchObject({
      application_type: 'web',
      grant_types: [GrantType.AuthorizationCode, GrantType.RefreshToken],
      token_endpoint_auth_method: 'client_secret_basic',
    });
  });

  it('should return correct metadata for M2M', () => {
    expect(getConstantClientMetadata(mockEnvSet, ApplicationType.MachineToMachine)).toMatchObject({
      application_type: 'web',
      grant_types: [GrantType.ClientCredentials],
      token_endpoint_auth_method: 'client_secret_basic',
      response_types: [],
    });
  });

  it('should include TokenExchange grant type when allowTokenExchange is true', () => {
    expect(
      getConstantClientMetadata(mockEnvSet, ApplicationType.SPA, { allowTokenExchange: true })
    ).toMatchObject({
      grant_types: [GrantType.AuthorizationCode, GrantType.RefreshToken, GrantType.TokenExchange],
    });

    expect(
      getConstantClientMetadata(mockEnvSet, ApplicationType.MachineToMachine, {
        allowTokenExchange: true,
      })
    ).toMatchObject({
      grant_types: [GrantType.ClientCredentials, GrantType.TokenExchange],
    });
  });

  it('should not include TokenExchange grant type when allowTokenExchange is false', () => {
    expect(
      getConstantClientMetadata(mockEnvSet, ApplicationType.SPA, { allowTokenExchange: false })
    ).toMatchObject({
      grant_types: [GrantType.AuthorizationCode, GrantType.RefreshToken],
    });
  });

  it('should use device code grant metadata for native device flow applications', () => {
    expect(
      getConstantClientMetadata(mockEnvSet, ApplicationType.Native, { isDeviceFlow: true })
    ).toMatchObject({
      application_type: 'native',
      grant_types: [GrantType.DeviceCode, GrantType.RefreshToken],
      token_endpoint_auth_method: 'none',
      response_types: [],
    });
  });

  it('should include token exchange on top of device flow grant types when enabled', () => {
    expect(
      getConstantClientMetadata(mockEnvSet, ApplicationType.Native, {
        allowTokenExchange: true,
        isDeviceFlow: true,
      })
    ).toMatchObject({
      grant_types: [GrantType.DeviceCode, GrantType.RefreshToken, GrantType.TokenExchange],
      response_types: [],
    });
  });

  it('should ignore device flow flag for non-native applications', () => {
    expect(
      getConstantClientMetadata(mockEnvSet, ApplicationType.SPA, { isDeviceFlow: true })
    ).toMatchObject({
      application_type: 'web',
      grant_types: [GrantType.AuthorizationCode, GrantType.RefreshToken],
      token_endpoint_auth_method: 'none',
    });
  });
});

describe('buildOidcClientMetadata()', () => {
  const metadata = {
    redirectUris: ['logto.dev'],
    postLogoutRedirectUris: ['logto.dev'],
    logoUri: 'logto.pnf',
  };
  expect(buildOidcClientMetadata()).toEqual({ redirectUris: [], postLogoutRedirectUris: [] });
  expect(buildOidcClientMetadata(metadata)).toEqual(metadata);
});

describe('validateMetadata', () => {
  describe('corsAllowedOrigins', () => {
    it('should not throw when corsAllowedOrigins is empty', () => {
      expect(() => {
        validateCustomClientMetadata('corsAllowedOrigins', []);
      }).not.toThrow();
    });

    it('should not throw when corsAllowedOrigins are all valid', () => {
      expect(() => {
        validateCustomClientMetadata('corsAllowedOrigins', [
          'http://localhost:3001',
          'https://logto.dev',
        ]);
      }).not.toThrow();
    });

    it('should throw when corsAllowedOrigins are not all valid', () => {
      expect(() => {
        validateCustomClientMetadata('corsAllowedOrigins', ['', 'logto.dev']);
      }).toThrow();
    });
  });

  describe.each(['idTokenTtl', 'refreshTokenTtl'])('%s', (ttlKey) => {
    test(`${ttlKey} should not throw when it is a number`, () => {
      expect(() => {
        validateCustomClientMetadata(ttlKey, 5000);
      }).not.toThrow();
    });

    test(`${ttlKey} should throw when it is not a number`, () => {
      expect(() => {
        validateCustomClientMetadata(ttlKey, 'string_value');
      }).toThrow();
    });
  });

  describe('maxAllowedGrants', () => {
    it('should not throw when it is a positive integer', () => {
      expect(() => {
        validateCustomClientMetadata('maxAllowedGrants', 3);
      }).not.toThrow();
    });

    it('should throw when it is not an integer', () => {
      expect(() => {
        validateCustomClientMetadata('maxAllowedGrants', 3.2);
      }).toThrow();
    });

    it('should throw when it is not a positive integer', () => {
      expect(() => {
        validateCustomClientMetadata('maxAllowedGrants', 0);
      }).toThrow();
    });
  });

  describe('grantTtlInDays', () => {
    afterEach(resetDevFeaturesEnabled);

    it.each([1, 180, 365])('accepts valid integer %s', (value) => {
      expect(() => {
        validateCustomClientMetadata('grantTtlInDays', value);
      }).not.toThrow();
    });

    it.each([0, -1, 366, 3.5, '30'])('rejects invalid value %p', (value) => {
      expect(() => {
        validateCustomClientMetadata('grantTtlInDays', value);
      }).toThrow();
    });

    it('accepts persisted grantTtlInDays when dev features are disabled', () => {
      setDevFeaturesEnabled(false);

      expect(() => {
        validateCustomClientMetadata('grantTtlInDays', 30);
      }).not.toThrow();
    });
  });
});

describe('getGrantTtlInSeconds()', () => {
  afterEach(resetDevFeaturesEnabled);

  it('returns configured grantTtlInDays in seconds when dev features are enabled', () => {
    setDevFeaturesEnabled(true);

    expect(getGrantTtlInSeconds({ grantTtlInDays: 7 })).toBe(7 * inSeconds.oneDay);
    expect(getGrantTtlInSeconds({ grantTtlInDays: 365 })).toBe(365 * inSeconds.oneDay);
  });

  it('falls back to defaultGrantTtlInDays when unset', () => {
    setDevFeaturesEnabled(true);

    expect(getGrantTtlInSeconds()).toBe(defaultGrantTtlInDays * inSeconds.oneDay);
    expect(getGrantTtlInSeconds({})).toBe(defaultGrantTtlInDays * inSeconds.oneDay);
  });

  it('falls back to defaultGrantTtlInDays when dev features are disabled', () => {
    setDevFeaturesEnabled(false);

    expect(getGrantTtlInSeconds({ grantTtlInDays: 7 })).toBe(
      defaultGrantTtlInDays * inSeconds.oneDay
    );
  });
});

describe('isOriginAllowed', () => {
  it('should return false if there is no corsAllowOrigins', () => {
    expect(isOriginAllowed('https://logto.dev', {})).toBeFalsy();
  });

  it('should return false if corsAllowOrigins is empty', () => {
    expect(
      isOriginAllowed('https://logto.dev', { [CustomClientMetadataKey.CorsAllowedOrigins]: [] })
    ).toBeFalsy();
  });

  it('should return false if corsAllowOrigins do not include the origin', () => {
    expect(
      isOriginAllowed('http://localhost:3001', {
        [CustomClientMetadataKey.CorsAllowedOrigins]: ['https://logto.dev'],
      })
    ).toBeFalsy();
  });

  it('should return true if corsAllowOrigins include the origin', () => {
    expect(
      isOriginAllowed('https://logto.dev', {
        [CustomClientMetadataKey.CorsAllowedOrigins]: ['https://logto.dev'],
      })
    ).toBeTruthy();
  });

  it('should return true if redirectUris include the origin', () => {
    expect(
      isOriginAllowed(
        'https://logto.dev',
        {
          [CustomClientMetadataKey.CorsAllowedOrigins]: [],
        },
        ['https://logto.dev/callback']
      )
    ).toBeTruthy();
  });

  it('should return true if redirectUris include a wildcard pattern that matches the origin', () => {
    expect(
      isOriginAllowed(
        'https://pr-123.myapp.example.com',
        {
          [CustomClientMetadataKey.CorsAllowedOrigins]: [],
        },
        ['https://*.myapp.example.com/callback']
      )
    ).toBeTruthy();
  });

  it('should return false if wildcard pattern does not match the origin (no subdomain)', () => {
    // *.example.com should NOT match example.com (requires at least one subdomain label)
    expect(
      isOriginAllowed(
        'https://example.com',
        {
          [CustomClientMetadataKey.CorsAllowedOrigins]: [],
        },
        ['https://*.example.com/callback']
      )
    ).toBeFalsy();
  });

  it('should require a hostname wildcard to match at least one character', () => {
    expect(
      isOriginAllowed('https://app-.example.com', {}, ['https://app-*.example.com/callback'])
    ).toBeFalsy();
    expect(
      isOriginAllowed('https://app-1.example.com', {}, ['https://App-*.example.com/callback'])
    ).toBeTruthy();
  });

  it('should return quickly for a hostname pattern with many wildcards', () => {
    const start = performance.now();
    expect(
      isOriginAllowed(`https://${'x'.repeat(80)}y.example.com`, {}, [
        'https://x*x*x*x*x*x*x.example.com/callback',
      ])
    ).toBeFalsy();
    expect(performance.now() - start).toBeLessThan(100);
  });

  it('should handle port matching with wildcards correctly', () => {
    // Same port should match
    expect(
      isOriginAllowed(
        'https://pr-123.example.com:8080',
        {
          [CustomClientMetadataKey.CorsAllowedOrigins]: [],
        },
        ['https://*.example.com:8080/callback']
      )
    ).toBeTruthy();

    // Different port should not match
    expect(
      isOriginAllowed(
        'https://pr-123.example.com:3000',
        {
          [CustomClientMetadataKey.CorsAllowedOrigins]: [],
        },
        ['https://*.example.com:8080/callback']
      )
    ).toBeFalsy();

    // Default port (443 for https) should match when not specified
    expect(
      isOriginAllowed(
        'https://pr-123.example.com',
        {
          [CustomClientMetadataKey.CorsAllowedOrigins]: [],
        },
        ['https://*.example.com/callback']
      )
    ).toBeTruthy();
  });

  it('should return false for protocol mismatch', () => {
    expect(
      isOriginAllowed(
        'http://pr-123.example.com',
        {
          [CustomClientMetadataKey.CorsAllowedOrigins]: [],
        },
        ['https://*.example.com/callback']
      )
    ).toBeFalsy();
  });

  it('should return true when only one of multiple wildcard patterns matches', () => {
    expect(
      isOriginAllowed(
        'https://pr-123.myapp.example.com',
        {
          [CustomClientMetadataKey.CorsAllowedOrigins]: [],
        },
        [
          'https://*.other-domain.com/callback',
          'https://*.myapp.example.com/callback',
          'https://*.another.com/callback',
        ]
      )
    ).toBeTruthy();
  });

  it('should handle malformed wildcard patterns gracefully', () => {
    // Invalid/malformed patterns should not crash and should return false
    expect(
      isOriginAllowed(
        'https://example.com',
        {
          [CustomClientMetadataKey.CorsAllowedOrigins]: [],
        },
        ['not-a-valid-url', 'https://*.example.com/callback']
      )
    ).toBeFalsy();
  });
});

describe('buildLoginPromptUrl', () => {
  it('should return the correct url for empty parameters', () => {
    expect(buildLoginPromptUrl({})).toBe('sign-in');
    expect(buildLoginPromptUrl({}, { appId: 'foo' })).toBe('sign-in?app_id=foo');
    expect(buildLoginPromptUrl({}, { appId: demoAppApplicationId })).toBe(
      'sign-in?app_id=' + demoAppApplicationId
    );
  });

  it('should return the correct url for firstScreen', () => {
    expect(buildLoginPromptUrl({ first_screen: FirstScreen.Register })).toBe('register');
    expect(buildLoginPromptUrl({ first_screen: FirstScreen.Register }, { appId: 'foo' })).toBe(
      'register?app_id=foo'
    );
    expect(
      buildLoginPromptUrl({ first_screen: FirstScreen.SignIn }, { appId: demoAppApplicationId })
    ).toBe('sign-in?app_id=demo-app');
    expect(
      buildLoginPromptUrl({ first_screen: FirstScreen.SignIn, login_hint: 'user@mail.com' })
    ).toBe('sign-in?login_hint=user%40mail.com');
    expect(
      buildLoginPromptUrl({ first_screen: FirstScreen.IdentifierSignIn, identifier: 'email phone' })
    ).toBe('identifier-sign-in?identifier=email+phone');
    expect(
      buildLoginPromptUrl({
        first_screen: FirstScreen.IdentifierRegister,
        identifier: 'username',
      })
    ).toBe('identifier-register?identifier=username');
    expect(buildLoginPromptUrl({ first_screen: FirstScreen.SingleSignOn })).toBe('single-sign-on');
    expect(buildLoginPromptUrl({ first_screen: FirstScreen.ResetPassword })).toBe('reset-password');

    // Legacy interactionMode support
    expect(buildLoginPromptUrl({ interaction_mode: InteractionMode.SignUp })).toBe('register');

    // Legacy FirstScreen.SignInDeprecated support
    expect(buildLoginPromptUrl({ first_screen: FirstScreen.SignInDeprecated })).toBe('sign-in');
  });

  it('should return the correct url for directSignIn', () => {
    expect(buildLoginPromptUrl({ direct_sign_in: 'method:target' })).toBe(
      'direct/method/target?fallback=sign-in'
    );
    expect(buildLoginPromptUrl({ direct_sign_in: 'method:target' }, { appId: 'foo' })).toBe(
      'direct/method/target?app_id=foo&fallback=sign-in'
    );
    expect(
      buildLoginPromptUrl({ direct_sign_in: 'method:target' }, { appId: demoAppApplicationId })
    ).toBe('direct/method/target?app_id=demo-app&fallback=sign-in');
    expect(buildLoginPromptUrl({ direct_sign_in: 'method' })).toBe(
      'direct/method?fallback=sign-in'
    );
    expect(buildLoginPromptUrl({ direct_sign_in: '' })).toBe('sign-in');
  });

  it('should forward confirm_redirect_policy to every entry, including step-up', () => {
    expect(buildLoginPromptUrl({ confirm_redirect_policy: 'password' }, { appId: 'foo' })).toBe(
      'sign-in?app_id=foo&confirm_redirect_policy=password'
    );
    expect(
      buildLoginPromptUrl({ confirm_redirect_policy: 'password', direct_sign_in: 'social:google' })
    ).toBe('direct/social/google?confirm_redirect_policy=password&fallback=sign-in');
    expect(
      buildLoginPromptUrl({ confirm_redirect_policy: 'password' }, undefined, {
        authenticationContext: {
          mode: AuthenticationContextMode.StepUp,
          requestedAcrValues: [LogtoAcr.Mfa],
        },
      })
    ).toBe('step-up?confirm_redirect_policy=password');
  });

  it('should return the correct url for mixed parameters', () => {
    expect(
      buildLoginPromptUrl({
        first_screen: FirstScreen.Register,
        direct_sign_in: 'method:target',
      })
    ).toBe('direct/method/target?fallback=register');
    expect(
      buildLoginPromptUrl(
        { first_screen: FirstScreen.Register, direct_sign_in: 'method:target' },
        { appId: demoAppApplicationId }
      )
    ).toBe('direct/method/target?app_id=demo-app&fallback=register');
  });

  it('should return the correct url containing token and login_hint ', () => {
    expect(
      buildLoginPromptUrl({ one_time_token: 'token_value', login_hint: 'user@mail.com' })
    ).toBe('sign-in?one_time_token=token_value&login_hint=user%40mail.com');

    expect(
      buildLoginPromptUrl({
        first_screen: FirstScreen.ResetPassword,
        one_time_token: 'token_value',
      })
    ).toBe('reset-password?one_time_token=token_value');

    expect(
      buildLoginPromptUrl({
        first_screen: FirstScreen.ResetPassword,
        one_time_token: 'token_value',
        login_hint: 'user@mail.com',
      })
    ).toBe('reset-password?one_time_token=token_value&login_hint=user%40mail.com');
  });

  it('should append shared experience params to the url', () => {
    expect(
      buildLoginPromptUrl(
        { first_screen: FirstScreen.SignIn },
        { appId: 'app_123', organizationId: 'org_123', uiLocales: 'fr-CA fr', theme: Theme.Dark }
      )
      // The theme is carried by the flow cookie, not the page URL.
    ).toBe('sign-in?app_id=app_123&organization_id=org_123&ui_locales=fr-CA+fr');
  });
});

describe('parseSharedExperienceParams', () => {
  it('should keep a supported theme and drop an unsupported one', () => {
    expect(parseSharedExperienceParams({ theme: 'dark' })).toEqual({ theme: Theme.Dark });
    expect(parseSharedExperienceParams({ theme: 'sepia' })).toEqual({});
  });

  it('should ignore repeated query values instead of throwing', () => {
    expect(
      parseSharedExperienceParams({
        app_id: ['app_1', 'app_2'],
        organization_id: 'org_123',
        ui_locales: ['zh-CN', 'en'],
      })
    ).toEqual({
      organizationId: 'org_123',
    });
  });
});
/* eslint-enable max-lines */
