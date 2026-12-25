import { type Nullable } from '@silverhand/essentials';
import {
  createMockPool,
  createMockQueryResult,
  sql,
  type QueryResultRow,
} from '@silverhand/slonik';
import { type PrimitiveValueExpression } from '@silverhand/slonik/dist/src/types.js';

import { expectSqlAssert } from '#src/utils/test-utils.js';

import ApplicationUserConsentOrganizationsQuery from './application-user-consent-organizations.js';

const createCapturingPool = (responses: Array<Nullable<Record<string, unknown>>>) => {
  const captured: Array<{ sql: string; values: readonly PrimitiveValueExpression[] }> = [];
  // eslint-disable-next-line @silverhand/fp/no-let -- cursor advances per captured query
  let cursor = 0;

  const pool = createMockPool({
    query: async (statement, values) => {
      // eslint-disable-next-line @silverhand/fp/no-mutating-methods -- collect executed statements
      captured.push({ sql: statement, values });
      const row = responses[cursor];
      if (row === undefined) {
        throw new Error(`Unexpected query #${cursor + 1}: ${statement}`);
      }
      // eslint-disable-next-line @silverhand/fp/no-mutation -- cursor advances per captured query
      cursor += 1;
      return createMockQueryResult(row === null ? [] : [row as QueryResultRow]);
    },
  });

  return { pool, captured };
};

const expectedUserLock = sql`
  select id
  from "users"
  where "id" = $1
  for update
`;

describe('ApplicationUserConsentOrganizationsQuery', () => {
  it('findConsent() returns the matched row by primary key', async () => {
    const consentRow = {
      tenantId: 'default',
      applicationId: 'app-1',
      organizationId: 'org-1',
      userId: 'user-1',
      resourceScopes: { 'https://api.example.com': ['read:project'] },
      organizationScopes: ['manage:member'],
    };
    const { pool, captured } = createCapturingPool([consentRow]);
    const query = new ApplicationUserConsentOrganizationsQuery(pool);

    await expect(query.findConsent('app-1', 'user-1', 'org-1')).resolves.toEqual(consentRow);

    expect(captured).toHaveLength(1);
    expectSqlAssert(
      captured[0]?.sql ?? '',
      sql`
        select "tenant_id", "application_id", "organization_id", "user_id", "resource_scopes", "organization_scopes"
        from "application_user_consent_organizations"
        where "application_id" = $1
        and "user_id" = $2
        and "organization_id" = $3
      `.sql
    );
    expect(captured[0]?.values).toEqual(['app-1', 'user-1', 'org-1']);
  });

  it('findConsent() returns null when no consent row exists', async () => {
    const { pool, captured } = createCapturingPool([null]);
    const query = new ApplicationUserConsentOrganizationsQuery(pool);

    await expect(query.findConsent('app-1', 'user-1', 'org-missing')).resolves.toBeNull();

    expect(captured).toHaveLength(1);
    expect(captured[0]?.values).toEqual(['app-1', 'user-1', 'org-missing']);
  });

  it('insert() is a no-op when called with no entries', async () => {
    const { pool, captured } = createCapturingPool([]);
    const query = new ApplicationUserConsentOrganizationsQuery(pool);

    await expect(query.insert()).resolves.toBeUndefined();
    expect(captured).toHaveLength(0);
  });

  it('insert() writes paired JSONB scopes with on conflict do nothing', async () => {
    const { pool, captured } = createCapturingPool([{}]);
    const query = new ApplicationUserConsentOrganizationsQuery(pool);

    await query.insert({
      applicationId: 'app-1',
      userId: 'user-1',
      organizationId: 'org-1',
      resourceScopes: { 'https://api.example.com': ['read:project'] },
      organizationScopes: ['manage:member'],
    });

    expect(captured).toHaveLength(1);
    expectSqlAssert(
      captured[0]?.sql ?? '',
      sql`
        insert into "application_user_consent_organizations" (
          "application_id",
          "user_id",
          "organization_id",
          "resource_scopes",
          "organization_scopes"
        ) values ($1, $2, $3, $4::jsonb, $5::jsonb)
        on conflict do nothing
      `.sql
    );
    expect(captured[0]?.values).toEqual([
      'app-1',
      'user-1',
      'org-1',
      JSON.stringify({ 'https://api.example.com': ['read:project'] }),
      JSON.stringify(['manage:member']),
    ]);
  });

  it('replace() locks user, deletes only removed orgs, and inserts orgs with on conflict do nothing', async () => {
    const { pool, captured } = createCapturingPool([{ id: 'user-1' }, {}, {}]);
    const query = new ApplicationUserConsentOrganizationsQuery(pool);

    await query.replace('app-1', 'user-1', ['org-keep', 'org-new'], {
      resourceScopes: { 'https://api.example.com': ['read:project'] },
      organizationScopes: ['manage:member'],
    });

    expect(captured).toHaveLength(3);
    expectSqlAssert(captured[0]?.sql ?? '', expectedUserLock.sql);
    expectSqlAssert(
      captured[1]?.sql ?? '',
      sql`
        delete from "application_user_consent_organizations"
        where "application_id" = $1
        and "user_id" = $2
        and not ("organization_id" = any($3::"varchar"[]))
      `.sql
    );
    expect(captured[1]?.values).toEqual(['app-1', 'user-1', ['org-keep', 'org-new']]);
    expectSqlAssert(
      captured[2]?.sql ?? '',
      sql`
        insert into "application_user_consent_organizations" (
          "application_id",
          "organization_id",
          "user_id",
          "resource_scopes",
          "organization_scopes"
        ) values ($1, $2, $3, $4::jsonb, $5::jsonb), ($6, $7, $8, $9::jsonb, $10::jsonb)
        on conflict do nothing
      `.sql
    );
    expect(captured[2]?.values).toEqual([
      'app-1',
      'org-keep',
      'user-1',
      JSON.stringify({ 'https://api.example.com': ['read:project'] }),
      JSON.stringify(['manage:member']),
      'app-1',
      'org-new',
      'user-1',
      JSON.stringify({ 'https://api.example.com': ['read:project'] }),
      JSON.stringify(['manage:member']),
    ]);
  });

  it('replace() deletes all orgs and skips insert when organizationIds is empty', async () => {
    const { pool, captured } = createCapturingPool([{ id: 'user-1' }, {}]);
    const query = new ApplicationUserConsentOrganizationsQuery(pool);

    await query.replace('app-1', 'user-1', [], { resourceScopes: {}, organizationScopes: [] });

    expect(captured).toHaveLength(2);
    expectSqlAssert(
      captured[1]?.sql ?? '',
      sql`
        delete from "application_user_consent_organizations"
        where "application_id" = $1
        and "user_id" = $2
        and not ("organization_id" = any($3::"varchar"[]))
      `.sql
    );
    expect(captured[1]?.values).toEqual(['app-1', 'user-1', []]);
  });

  it('locks Alice and deletes only her TaskBoard consents even if none remain', async () => {
    const { pool, captured } = createCapturingPool([{ id: 'user-alice' }, null]);
    const query = new ApplicationUserConsentOrganizationsQuery(pool);

    await query.deleteAllByApplicationAndUser('app-taskboard', 'user-alice');

    expect(captured).toHaveLength(2);
    expectSqlAssert(captured[0]?.sql ?? '', expectedUserLock.sql);
    expect(captured[0]?.values).toEqual(['user-alice']);
    expectSqlAssert(
      captured[1]?.sql ?? '',
      sql`
        delete from "application_user_consent_organizations"
        where "application_id" = $1
        and "user_id" = $2
      `.sql
    );
    expect(captured[1]?.values).toEqual(['app-taskboard', 'user-alice']);
  });

  it('skips organization consent writes when the user selects no organizations', async () => {
    const { pool, captured } = createCapturingPool([]);
    const query = new ApplicationUserConsentOrganizationsQuery(pool);
    const scopes = { resourceScopes: {}, organizationScopes: [] };

    await query.upsertConsentedScopes(
      { applicationId: 'app-1', userId: 'user-1', organizationIds: [], ...scopes },
      scopes
    );

    expect(captured).toHaveLength(0);
  });

  it('upsertConsentedScopes() inserts normalized scopes for a new row without applying legacyNullFallback', async () => {
    const { pool, captured } = createCapturingPool([{ id: 'user-1' }, null, {}]);
    const query = new ApplicationUserConsentOrganizationsQuery(pool);

    await query.upsertConsentedScopes(
      {
        applicationId: 'app-1',
        userId: 'user-1',
        organizationIds: ['org-1'],
        resourceScopes: {
          'https://api.example.com': ['write:project', 'read:project', 'read:project'],
          'https://api.empty.com': [],
        },
        organizationScopes: ['manage:member', 'manage:member', 'invite:member'],
      },
      {
        resourceScopes: { 'https://api.fallback.com': ['fallback:read'] },
        organizationScopes: ['fallback:org'],
      }
    );

    expect(captured).toHaveLength(3);
    expectSqlAssert(captured[0]?.sql ?? '', expectedUserLock.sql);
    expectSqlAssert(
      captured[1]?.sql ?? '',
      sql`
        select "organization_id", "resource_scopes", "organization_scopes"
        from "application_user_consent_organizations"
        where "application_id" = $1
        and "user_id" = $2
        and "organization_id" = any($3::"varchar"[])
        for update
      `.sql
    );
    expectSqlAssert(
      captured[2]?.sql ?? '',
      sql`
        insert into "application_user_consent_organizations" (
          "application_id",
          "user_id",
          "organization_id",
          "resource_scopes",
          "organization_scopes"
        ) values ($1, $2, $3, $4::jsonb, $5::jsonb)
        on conflict (
          "tenant_id",
          "application_id",
          "organization_id",
          "user_id"
        ) do update set
          "resource_scopes" = excluded."resource_scopes",
          "organization_scopes" = excluded."organization_scopes"
      `.sql
    );
    expect(captured[2]?.values).toEqual([
      'app-1',
      'user-1',
      'org-1',
      JSON.stringify({ 'https://api.example.com': ['read:project', 'write:project'] }),
      JSON.stringify(['invite:member', 'manage:member']),
    ]);
  });

  it('writes all selected organizations in one statement and keeps prior scopes separate', async () => {
    const { pool, captured } = createCapturingPool([
      { id: 'user-1' },
      {
        organizationId: 'org-1',
        resourceScopes: {
          'https://api.one.com': ['read:project'],
          'https://api.kept.com': ['read:kept'],
        },
        organizationScopes: ['org:read'],
      },
      {},
    ]);
    const query = new ApplicationUserConsentOrganizationsQuery(pool);

    await query.upsertConsentedScopes(
      {
        applicationId: 'app-1',
        userId: 'user-1',
        organizationIds: ['org-2', 'org-1', 'org-2'],
        resourceScopes: {
          'https://api.one.com': ['write:project', 'read:project'],
          'https://api.two.com': ['read:billing'],
          'https://api.empty.com': [],
        },
        organizationScopes: ['org:write'],
      },
      {
        resourceScopes: { 'https://api.fallback.com': ['fallback:read'] },
        organizationScopes: ['fallback:org'],
      }
    );

    expect(captured).toHaveLength(3);
    expect(captured[1]?.values).toEqual(['app-1', 'user-1', ['org-2', 'org-1']]);
    expect(captured[2]?.values).toEqual([
      'app-1',
      'user-1',
      'org-2',
      JSON.stringify({
        'https://api.one.com': ['read:project', 'write:project'],
        'https://api.two.com': ['read:billing'],
      }),
      JSON.stringify(['org:write']),
      'app-1',
      'user-1',
      'org-1',
      JSON.stringify({
        'https://api.one.com': ['read:project', 'write:project'],
        'https://api.kept.com': ['read:kept'],
        'https://api.two.com': ['read:billing'],
      }),
      JSON.stringify(['org:read', 'org:write']),
    ]);
  });

  it('upsertConsentedScopes() keeps explicit empty JSONB columns without applying legacyNullFallback', async () => {
    const { pool, captured } = createCapturingPool([
      { id: 'user-1' },
      { organizationId: 'org-1', resourceScopes: {}, organizationScopes: [] },
      {},
    ]);
    const query = new ApplicationUserConsentOrganizationsQuery(pool);

    await query.upsertConsentedScopes(
      {
        applicationId: 'app-1',
        userId: 'user-1',
        organizationIds: ['org-1'],
        resourceScopes: {},
        organizationScopes: [],
      },
      {
        resourceScopes: { 'https://api.fallback.com': ['fallback:read'] },
        organizationScopes: ['fallback:org'],
      }
    );

    expect(captured[2]?.values).toEqual([
      'app-1',
      'user-1',
      'org-1',
      JSON.stringify({}),
      JSON.stringify([]),
    ]);
  });

  it('upsertConsentedScopes() merges legacyNullFallback when updating a legacy (NULL, NULL) row', async () => {
    const { pool, captured } = createCapturingPool([
      { id: 'user-1' },
      { organizationId: 'org-1', resourceScopes: null, organizationScopes: null },
      {},
    ]);
    const query = new ApplicationUserConsentOrganizationsQuery(pool);

    await query.upsertConsentedScopes(
      {
        applicationId: 'app-1',
        userId: 'user-1',
        organizationIds: ['org-1'],
        resourceScopes: { 'https://api.one.com': ['write'] },
        organizationScopes: ['org:write'],
      },
      {
        resourceScopes: {
          'https://api.one.com': ['read', 'read'],
          'https://api.two.com': ['view'],
          'https://api.none.com': [],
        },
        organizationScopes: ['org:read', 'org:read'],
      }
    );

    expect(captured[2]?.values).toEqual([
      'app-1',
      'user-1',
      'org-1',
      JSON.stringify({
        'https://api.one.com': ['read', 'write'],
        'https://api.two.com': ['view'],
      }),
      JSON.stringify(['org:read', 'org:write']),
    ]);
  });

  it('upsertConsentedScopes() writes paired non-NULL JSONB and merges incoming scopes for a legacy (NULL, NULL) row with an empty legacyNullFallback', async () => {
    const { pool, captured } = createCapturingPool([
      { id: 'user-1' },
      { organizationId: 'org-1', resourceScopes: null, organizationScopes: null },
      {},
    ]);
    const query = new ApplicationUserConsentOrganizationsQuery(pool);

    await query.upsertConsentedScopes(
      {
        applicationId: 'app-1',
        userId: 'user-1',
        organizationIds: ['org-1'],
        resourceScopes: {
          'https://api.one.com': ['write', 'read'],
          'https://api.empty.com': [],
        },
        organizationScopes: ['org:write', 'org:read'],
      },
      { organizationScopes: [], resourceScopes: {} }
    );

    expect(captured).toHaveLength(3);
    expect(captured[2]?.values).toEqual([
      'app-1',
      'user-1',
      'org-1',
      JSON.stringify({ 'https://api.one.com': ['read', 'write'] }),
      JSON.stringify(['org:read', 'org:write']),
    ]);
  });
});
