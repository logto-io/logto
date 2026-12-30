import { ReservedResource } from '@logto/core-kit';
import {
  type ApplicationUserConsentOrganization,
  type MissingResourceScopes,
  type OrganizationScope,
  type Resource,
  type Scope,
} from '@logto/schemas';

import { mockResource } from '#src/__mocks__/index.js';
import { type OrganizationConsentRow } from '#src/queries/application.user-consent-organizations.js';

import {
  buildIncrementalConsentResourceScopesToGrant,
  computeOrganizationConsentScopes,
  getApprovedUserResourceScopes,
  getRequestedResourceIndicators,
  getValidRequestedOrganizationScopes,
  parseRequestedScopes,
  toConsentedOrganizationScopePayload,
  type EnabledOrganizationConsentConfig,
} from './organization-consent-scopes.js';

const apiOne: Resource = {
  ...mockResource,
  id: 'res-1',
  name: 'Projects API',
  indicator: 'https://api.projects.example.com',
};

const apiTwo: Resource = {
  ...mockResource,
  id: 'res-2',
  name: 'Billing API',
  indicator: 'https://api.billing.example.com',
};

const buildScope = (id: string, resourceId: string, name: string): Scope => ({
  tenantId: 'default',
  id,
  resourceId,
  name,
  description: `${name} description`,
  createdAt: 0,
});

const buildOrgScope = (id: string, name: string): OrganizationScope => ({
  tenantId: 'default',
  id,
  name,
  description: `${name} description`,
});

const summarizeScopes = (list: readonly MissingResourceScopes[]) =>
  list.map(({ resource: { indicator }, scopes }) => ({
    indicator,
    scopes: scopes.map(({ name }) => name),
  }));

const readProjectScope = buildScope('scope-1', apiOne.id, 'read:project');
const writeProjectScope = buildScope('scope-2', apiOne.id, 'write:project');
const readBillingScope = buildScope('scope-3', apiTwo.id, 'read:billing');
const personalOnlyScope = buildScope('scope-4', apiOne.id, 'personal:read');

const orgReadScope = buildOrgScope('org-scope-1', 'read:member');
const orgWriteScope = buildOrgScope('org-scope-2', 'manage:member');

const enabledConfig: EnabledOrganizationConsentConfig = {
  organizationScopes: [orgReadScope, orgWriteScope],
  organizationResourceScopes: [
    { resource: apiOne, scopes: [readProjectScope, writeProjectScope] },
    { resource: apiTwo, scopes: [readBillingScope] },
  ],
};

describe('organization consent scope helpers', () => {
  it('parses whitespace-separated scopes and resource indicators', () => {
    expect(parseRequestedScopes('  openid   profile\tread:project openid  ')).toEqual([
      'openid',
      'profile',
      'read:project',
    ]);
    expect(parseRequestedScopes()).toEqual([]);

    expect(getRequestedResourceIndicators('https://api.example.com')).toEqual(
      new Set(['https://api.example.com'])
    );
    expect(getRequestedResourceIndicators('')).toEqual(new Set());
    expect(
      getRequestedResourceIndicators([
        'https://api.a.com',
        '',
        'https://api.b.com',
        'https://api.a.com',
      ])
    ).toEqual(new Set(['https://api.a.com', 'https://api.b.com']));
    expect(getRequestedResourceIndicators(123)).toEqual(new Set());
    expect(getRequestedResourceIndicators()).toEqual(new Set());
  });

  it('computes valid requested org-level scopes gated by requested resource indicators and app config', () => {
    const valid = getValidRequestedOrganizationScopes({
      enabledConfig,
      requestedScopes: ['read:member', 'read:project', 'read:billing', 'unconfigured:scope'],
      requestedResourceIndicators: new Set([ReservedResource.Organization, apiOne.indicator]),
    });

    expect(valid.organizationScopes).toEqual([orgReadScope]);
    expect(valid.organizationResourceScopes).toEqual([
      { resource: apiOne, scopes: [readProjectScope] },
    ]);
    expect(toConsentedOrganizationScopePayload(valid)).toEqual({
      organizationScopes: ['read:member'],
      resourceScopes: {
        [apiOne.indicator]: ['read:project'],
      },
    });
  });

  it('does not include organizationScopes when ReservedResource.Organization was not requested', () => {
    const valid = getValidRequestedOrganizationScopes({
      enabledConfig,
      requestedScopes: ['read:member', 'read:project'],
      requestedResourceIndicators: new Set([apiOne.indicator]),
    });

    expect(valid.organizationScopes).toEqual([]);
    expect(valid.organizationResourceScopes).toEqual([
      { resource: apiOne, scopes: [readProjectScope] },
    ]);
  });

  describe('computeOrganizationConsentScopes', () => {
    const requestedOrgConfig: EnabledOrganizationConsentConfig = {
      organizationScopes: [orgReadScope, orgWriteScope],
      organizationResourceScopes: [
        { resource: apiOne, scopes: [readProjectScope, writeProjectScope] },
      ],
    };

    it('returns all valid requested scopes as missing when the organization is unconnected', () => {
      const result = computeOrganizationConsentScopes({
        enabledConfig,
        requestedOrgConfig,
        consentRow: null,
      });

      expect(result.isOrganizationConsented).toBe(false);
      expect(result.consentedResourceScopes).toEqual([]);
      expect(summarizeScopes(result.missingResourceScopes)).toEqual([
        { indicator: ReservedResource.Organization, scopes: ['read:member', 'manage:member'] },
        { indicator: apiOne.indicator, scopes: ['read:project', 'write:project'] },
      ]);
    });

    it('splits missing vs consented scopes and includes cross-device previously consented app-enabled scopes', () => {
      const consentRow: ApplicationUserConsentOrganization = {
        tenantId: 'default',
        applicationId: 'app-1',
        userId: 'user-1',
        organizationId: 'org-1',
        organizationScopes: ['read:member', 'removed:org_scope'],
        resourceScopes: {
          [apiOne.indicator]: ['read:project', 'removed:api_scope'],
          [apiTwo.indicator]: ['read:billing'],
          'https://removed.api.example.com': ['old:scope'],
        },
      };

      const result = computeOrganizationConsentScopes({
        enabledConfig,
        requestedOrgConfig,
        consentRow,
      });

      expect(result.isOrganizationConsented).toBe(true);
      expect(summarizeScopes(result.missingResourceScopes)).toEqual([
        { indicator: ReservedResource.Organization, scopes: ['manage:member'] },
        { indicator: apiOne.indicator, scopes: ['write:project'] },
      ]);
      // Includes apiTwo ('read:billing') even though current request only asked for apiOne,
      // and excludes scopes/resources no longer enabled on the application.
      expect(summarizeScopes(result.consentedResourceScopes)).toEqual([
        { indicator: ReservedResource.Organization, scopes: ['read:member'] },
        { indicator: apiOne.indicator, scopes: ['read:project'] },
        { indicator: apiTwo.indicator, scopes: ['read:billing'] },
      ]);
    });

    it('treats explicit empty JSONB columns as connected with zero consented scopes', () => {
      const consentRow: ApplicationUserConsentOrganization = {
        tenantId: 'default',
        applicationId: 'app-1',
        userId: 'user-1',
        organizationId: 'org-1',
        organizationScopes: [],
        resourceScopes: {},
      };

      const result = computeOrganizationConsentScopes({
        enabledConfig,
        requestedOrgConfig,
        consentRow,
      });

      expect(result.isOrganizationConsented).toBe(true);
      expect(result.consentedResourceScopes).toEqual([]);
      expect(result.missingResourceScopes).toHaveLength(2);
    });

    it('distinguishes prior organization consent even when no scopes are requested', () => {
      const emptyRequest: EnabledOrganizationConsentConfig = {
        organizationScopes: [],
        organizationResourceScopes: [],
      };
      const connectedRow: ApplicationUserConsentOrganization = {
        tenantId: 'default',
        applicationId: 'app-1',
        userId: 'user-1',
        organizationId: 'org-1',
        organizationScopes: [],
        resourceScopes: {},
      };

      expect(
        computeOrganizationConsentScopes({
          enabledConfig,
          requestedOrgConfig: emptyRequest,
          consentRow: null,
        })
      ).toEqual({
        isOrganizationConsented: false,
        missingResourceScopes: [],
        consentedResourceScopes: [],
      });
      expect(
        computeOrganizationConsentScopes({
          enabledConfig,
          requestedOrgConfig: emptyRequest,
          consentRow: connectedRow,
        }).isOrganizationConsented
      ).toBe(true);
    });

    it('falls back to all enabled app org scopes for pre-backfill legacy (NULL, NULL) rows', () => {
      const legacyNullRow: OrganizationConsentRow = {
        tenantId: 'default',
        applicationId: 'app-1',
        userId: 'user-1',
        organizationId: 'org-1',
        organizationScopes: null,
        resourceScopes: null,
      };

      const result = computeOrganizationConsentScopes({
        enabledConfig,
        requestedOrgConfig,
        consentRow: legacyNullRow,
      });

      expect(result.isOrganizationConsented).toBe(true);
      expect(result.missingResourceScopes).toEqual([]);
      expect(summarizeScopes(result.consentedResourceScopes)).toEqual([
        { indicator: ReservedResource.Organization, scopes: ['read:member', 'manage:member'] },
        { indicator: apiOne.indicator, scopes: ['read:project', 'write:project'] },
        { indicator: apiTwo.indicator, scopes: ['read:billing'] },
      ]);
    });

    it('moves legacy rejected scopes from consented to missing, even for (NULL, NULL) rows', () => {
      const result = computeOrganizationConsentScopes({
        enabledConfig,
        requestedOrgConfig,
        consentRow: {
          tenantId: 'default',
          applicationId: 'app-1',
          userId: 'user-1',
          organizationId: 'org-1',
          organizationScopes: null,
          resourceScopes: null,
        },
        // `disabled:scope` is not enabled by the app, so it must not surface anywhere.
        legacyRejectedResourceScopes: { [apiOne.indicator]: ['write:project', 'disabled:scope'] },
      });

      expect(result.isOrganizationConsented).toBe(true);
      expect(summarizeScopes(result.missingResourceScopes)).toEqual([
        { indicator: apiOne.indicator, scopes: ['write:project'] },
      ]);
      expect(summarizeScopes(result.consentedResourceScopes)).toEqual([
        { indicator: ReservedResource.Organization, scopes: ['read:member', 'manage:member'] },
        { indicator: apiOne.indicator, scopes: ['read:project'] },
        { indicator: apiTwo.indicator, scopes: ['read:billing'] },
      ]);
    });
  });

  it('does not grant user-level access when the same scope was shown only for an organization', () => {
    const approvedScopes = { user: {}, organization: { [apiOne.indicator]: ['read:project'] } };
    const userResourceScopes = getApprovedUserResourceScopes(
      [{ resource: apiOne, scopes: [readProjectScope] }],
      approvedScopes.user
    );
    const requestedOrgScopes = toConsentedOrganizationScopePayload(
      getValidRequestedOrganizationScopes({
        enabledConfig,
        requestedScopes: ['read:project'],
        requestedResourceIndicators: new Set([apiOne.indicator]),
        approvedScopes: approvedScopes.organization,
      })
    );

    // The shared Grant would look identical if both sections had approved read:project.
    expect(userResourceScopes).toEqual([]);
    expect(requestedOrgScopes.resourceScopes).toEqual(approvedScopes.organization);
    expect(
      buildIncrementalConsentResourceScopesToGrant({
        userResourceScopes,
        requestedOrgScopes,
      })
    ).toEqual(approvedScopes.organization);
  });

  it('merges user-level and organization scopes into the Grant without empty entries', () => {
    const result = buildIncrementalConsentResourceScopesToGrant({
      userResourceScopes: [
        {
          resource: { id: apiOne.id, name: apiOne.name, indicator: apiOne.indicator },
          scopes: [
            {
              id: personalOnlyScope.id,
              name: personalOnlyScope.name,
              description: personalOnlyScope.description,
            },
            {
              id: readProjectScope.id,
              name: readProjectScope.name,
              description: readProjectScope.description,
            },
          ],
        },
      ],
      requestedOrgScopes: {
        organizationScopes: ['read:member'],
        resourceScopes: {
          [apiOne.indicator]: ['read:project', 'write:project'],
          [apiTwo.indicator]: ['read:billing'],
          'https://api.empty.example.com': [],
        },
      },
    });

    expect(result).toEqual({
      [apiOne.indicator]: ['personal:read', 'read:project', 'write:project'],
      [ReservedResource.Organization]: ['read:member'],
      [apiTwo.indicator]: ['read:billing'],
    });
  });
});
