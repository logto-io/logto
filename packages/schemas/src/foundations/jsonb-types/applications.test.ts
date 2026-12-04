import { UserScope } from '@logto/core-kit';
import { describe, expect, it } from 'vitest';

import {
  consentedOrganizationScopesGuard,
  consentedResourceScopesGuard,
  protectedAppMetadataGuard,
} from './applications.js';

const protectedAppMetadata = {
  host: 'example.com',
  origin: 'https://example.com',
  sessionDuration: 3600,
  pageRules: [],
};

describe('protectedAppMetadataGuard', () => {
  it('accepts additional scopes with extended ID token claims', () => {
    expect(
      protectedAppMetadataGuard.safeParse({
        ...protectedAppMetadata,
        additionalScopes: [UserScope.CustomData],
      }).success
    ).toBe(true);
  });

  it('rejects additional scopes without extended ID token claims', () => {
    expect(
      protectedAppMetadataGuard.safeParse({
        ...protectedAppMetadata,
        additionalScopes: [UserScope.Sessions],
      }).success
    ).toBe(false);
  });
});

describe('consentedResourceScopesGuard', () => {
  it('accepts resource-indicator maps including empty objects', () => {
    expect(consentedResourceScopesGuard.safeParse({}).success).toBe(true);
    expect(
      consentedResourceScopesGuard.safeParse({
        'https://api.example.com': ['read:project', 'write:project'],
        'https://billing.example.com': [],
      }).success
    ).toBe(true);
  });

  it('rejects non-record or non-string-array values', () => {
    expect(consentedResourceScopesGuard.safeParse([]).success).toBe(false);
    expect(
      consentedResourceScopesGuard.safeParse({
        'https://api.example.com': 'read:project',
      }).success
    ).toBe(false);
  });
});

describe('consentedOrganizationScopesGuard', () => {
  it('accepts arrays of scope names including empty arrays', () => {
    expect(consentedOrganizationScopesGuard.safeParse([]).success).toBe(true);
    expect(
      consentedOrganizationScopesGuard.safeParse(['read:member', 'manage:member']).success
    ).toBe(true);
  });

  it('rejects non-string-array payloads', () => {
    expect(consentedOrganizationScopesGuard.safeParse({}).success).toBe(false);
    expect(consentedOrganizationScopesGuard.safeParse([123]).success).toBe(false);
  });
});
