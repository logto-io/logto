import { type User } from '@logto/schemas';

import { mockUser } from '#src/__mocks__/user.js';
import { MockTenant } from '#src/test-utils/tenant.js';

import { getAcceptedUserClaims, getUserClaimsData } from './scope.js';

const use = {
  idToken: 'id_token',
  userinfo: 'userinfo',
} as const;

const profileExpectation = Object.freeze([
  'name',
  'family_name',
  'given_name',
  'middle_name',
  'nickname',
  'preferred_username',
  'profile',
  'picture',
  'website',
  'gender',
  'birthdate',
  'zoneinfo',
  'locale',
  'updated_at',
  'username',
  'created_at',
]);

describe('OIDC getUserClaims()', () => {
  it('should return proper ID Token claims without extended claims by default', () => {
    expect(
      getAcceptedUserClaims({
        use: use.idToken,
        scope: 'openid profile',
        rejected: [],
      })
    ).toEqual(profileExpectation);

    expect(
      getAcceptedUserClaims({
        use: use.idToken,
        scope: 'openid profile email phone',
        rejected: [],
      })
    ).toEqual([
      ...profileExpectation,
      'email',
      'email_verified',
      'phone_number',
      'phone_number_verified',
    ]);

    // Extended claims (custom_data, identities) are not included without enabledExtendedIdTokenClaims
    expect(
      getAcceptedUserClaims({
        use: use.idToken,
        scope: 'openid profile custom_data identities',
        rejected: [],
      })
    ).toEqual(profileExpectation);

    expect(
      getAcceptedUserClaims({
        use: use.idToken,
        scope: 'openid profile email',
        rejected: ['email_verified'],
      })
    ).toEqual([...profileExpectation, 'email']);
  });

  it('should return extended claims when explicitly enabled', () => {
    // With custom_data enabled
    expect(
      getAcceptedUserClaims({
        use: use.idToken,
        scope: 'openid profile custom_data',
        rejected: [],
        enabledExtendedIdTokenClaims: ['custom_data'],
      })
    ).toEqual([...profileExpectation, 'custom_data']);

    // With multiple extended claims enabled
    expect(
      getAcceptedUserClaims({
        use: use.idToken,
        scope: 'openid profile custom_data identities',
        rejected: [],
        enabledExtendedIdTokenClaims: ['custom_data', 'identities', 'sso_identities'],
      })
    ).toEqual([...profileExpectation, 'custom_data', 'identities', 'sso_identities']);

    // With roles, organizations, and organization_roles enabled
    expect(
      getAcceptedUserClaims({
        use: use.idToken,
        scope:
          'openid profile roles urn:logto:scope:organizations urn:logto:scope:organization_roles',
        rejected: [],
        enabledExtendedIdTokenClaims: [
          'roles',
          'organizations',
          'organization_data',
          'organization_roles',
        ],
      })
    ).toEqual([
      ...profileExpectation,
      'roles',
      'organizations',
      'organization_data',
      'organization_roles',
    ]);
  });

  it('should return proper Userinfo claims (not affected by enabledExtendedIdTokenClaims)', () => {
    // Userinfo always includes all claims for the requested scopes
    expect(
      getAcceptedUserClaims({
        use: use.userinfo,
        scope: 'openid profile custom_data identities',
        rejected: [],
      })
    ).toEqual([...profileExpectation, 'custom_data', 'identities', 'sso_identities']);

    // EnabledExtendedIdTokenClaims should not affect userinfo
    expect(
      getAcceptedUserClaims({
        use: use.userinfo,
        scope: 'openid profile custom_data identities',
        rejected: [],
        enabledExtendedIdTokenClaims: [],
      })
    ).toEqual([...profileExpectation, 'custom_data', 'identities', 'sso_identities']);
  });

  it('should ignore account API management scopes in getUserClaims()', () => {
    expect(
      getAcceptedUserClaims({
        use: use.idToken,
        scope:
          'openid profile urn:logto:scope:sessions urn:logto:scope:trusted_devices urn:logto:scope:personal_access_tokens',
        rejected: [],
      })
    ).toEqual(profileExpectation);

    expect(
      getAcceptedUserClaims({
        use: use.userinfo,
        scope:
          'openid profile urn:logto:scope:sessions urn:logto:scope:trusted_devices urn:logto:scope:personal_access_tokens',
        rejected: [],
      })
    ).toEqual(profileExpectation);
  });
});

describe('OIDC getUserClaimsData()', () => {
  const { libraries, queries } = new MockTenant();
  const claimOptions = {
    userLibrary: libraries.users,
    organizationQueries: queries.organizations,
    updatedAtInSeconds: false,
  };

  it.each([
    { updatedAtInSeconds: true, expected: 1_765_785_600 },
    { updatedAtInSeconds: false, expected: 1_765_785_600_999 },
  ])(
    'returns updated_at as $expected and keeps created_at in milliseconds',
    async ({ updatedAtInSeconds, expected }) => {
      const user = { ...mockUser, updatedAt: 1_765_785_600_999 };
      const data = await getUserClaimsData(user, ['updated_at', 'created_at'], {
        ...claimOptions,
        updatedAtInSeconds,
      });

      expect(Object.fromEntries(data)).toEqual({
        updated_at: expected,
        created_at: user.createdAt,
      });
    }
  );

  const getPreferredUsername = async (user: User): Promise<unknown> => {
    const data = await getUserClaimsData(user, ['preferred_username'], claimOptions);
    return data.find(([claim]) => claim === 'preferred_username')?.[1];
  };

  it('falls back to username when profile.preferredUsername is unset', async () => {
    await expect(getPreferredUsername(mockUser)).resolves.toBe(mockUser.username);
  });

  it('uses profile.preferredUsername when set', async () => {
    const user = { ...mockUser, profile: { preferredUsername: 'alice_the_great' } };
    await expect(getPreferredUsername(user)).resolves.toBe('alice_the_great');
  });

  it('returns undefined when both username and profile.preferredUsername are unset', async () => {
    const user = { ...mockUser, username: null };
    await expect(getPreferredUsername(user)).resolves.toBeUndefined();
  });
});
