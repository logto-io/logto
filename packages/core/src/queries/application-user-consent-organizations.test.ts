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

    await expect(
      query.findConsent({
        applicationId: 'app-1',
        userId: 'user-1',
        organizationId: 'org-1',
      })
    ).resolves.toEqual(consentRow);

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

    await expect(
      query.findConsent({
        applicationId: 'app-1',
        userId: 'user-1',
        organizationId: 'org-missing',
      })
    ).resolves.toBeNull();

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
    expectSqlAssert(
      captured[0]?.sql ?? '',
      sql`
        select id
        from "users"
        where "id" = $1
        for update
      `.sql
    );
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

  it('upsertConsentedScopes() normalizes inputs and atomically merges JSONB scopes on conflict', async () => {
    const { pool, captured } = createCapturingPool([{}]);
    const query = new ApplicationUserConsentOrganizationsQuery(pool);

    await query.upsertConsentedScopes({
      applicationId: 'app-1',
      userId: 'user-1',
      organizationId: 'org-1',
      resourceScopes: {
        'https://api.example.com': ['read:project', 'write:project', 'read:project'],
        'https://api.empty.com': [],
      },
      organizationScopes: ['manage:member', 'manage:member', 'invite:member'],
    });

    expect(captured).toHaveLength(1);
    const statement = captured[0]?.sql ?? '';
    expectSqlAssert(
      statement,
      sql`
        insert into "application_user_consent_organizations" (
          "application_id",
          "user_id",
          "organization_id",
          "resource_scopes",
          "organization_scopes"
        ) values (
          $1,
          $2,
          $3,
          $4::jsonb,
          $5::jsonb
        )
        on conflict (
          "tenant_id",
          "application_id",
          "organization_id",
          "user_id"
        ) do update set
          "organization_scopes" = coalesce(
            (
              select jsonb_agg(scope order by scope)
              from (
                select existing_scope.scope
                from jsonb_array_elements_text(
                  coalesce(
                    "application_user_consent_organizations"."organization_scopes",
                    $6::jsonb
                  )
                ) as existing_scope(scope)
                union
                select excluded_scope.scope
                from jsonb_array_elements_text(
                  excluded."organization_scopes"
                ) as excluded_scope(scope)
              ) as merged_organization_scopes
            ),
            '[]'::jsonb
          ),
          "resource_scopes" = coalesce(
            (
              select jsonb_object_agg(indicator, scopes)
              from (
                select
                  indicator,
                  jsonb_agg(scope order by scope) as scopes
                from (
                  select existing_entry.key as indicator, existing_scope.scope
                  from jsonb_each(
                    coalesce(
                      "application_user_consent_organizations"."resource_scopes",
                      $7::jsonb
                    )
                  ) as existing_entry
                  cross join lateral jsonb_array_elements_text(
                    existing_entry.value
                  ) as existing_scope(scope)
                  union
                  select excluded_entry.key as indicator, excluded_scope.scope
                  from jsonb_each(excluded."resource_scopes") as excluded_entry
                  cross join lateral jsonb_array_elements_text(
                    excluded_entry.value
                  ) as excluded_scope(scope)
                ) as merged_resource_scopes
                group by indicator
              ) as grouped_resource_scopes
            ),
            '{}'::jsonb
          )
      `.sql
    );
    expect(captured[0]?.values).toEqual([
      'app-1',
      'user-1',
      'org-1',
      JSON.stringify({ 'https://api.example.com': ['read:project', 'write:project'] }),
      JSON.stringify(['manage:member', 'invite:member']),
      JSON.stringify([]),
      JSON.stringify({}),
    ]);
  });

  it('upsertConsentedScopes() binds normalized legacyNullFallback scopes for transition NULL rows', async () => {
    const { pool, captured } = createCapturingPool([{}]);
    const query = new ApplicationUserConsentOrganizationsQuery(pool);

    await query.upsertConsentedScopes(
      {
        applicationId: 'app-1',
        userId: 'user-1',
        organizationId: 'org-1',
        resourceScopes: {},
        organizationScopes: [],
      },
      {
        resourceScopes: {
          'https://api.one.com': ['read', 'read'],
          'https://api.two.com': ['write'],
          'https://api.none.com': [],
        },
        organizationScopes: ['org:read', 'org:read'],
      }
    );

    expect(captured).toHaveLength(1);
    expect(captured[0]?.values).toEqual([
      'app-1',
      'user-1',
      'org-1',
      JSON.stringify({}),
      JSON.stringify([]),
      JSON.stringify(['org:read']),
      JSON.stringify({
        'https://api.one.com': ['read'],
        'https://api.two.com': ['write'],
      }),
    ]);
  });

  it('findOrganizationsByApplicationIdsAndUserId() skips querying when applicationIds is empty', async () => {
    const { pool, captured } = createCapturingPool([]);
    const query = new ApplicationUserConsentOrganizationsQuery(pool);

    await expect(query.findOrganizationsByApplicationIdsAndUserId([], 'user-1')).resolves.toEqual(
      []
    );
    expect(captured).toHaveLength(0);
  });

  it('findOrganizationsByApplicationIdsAndUserId() batch-loads consented organizations with plain-column predicates and deterministic ordering', async () => {
    const mockRows = [
      { applicationId: 'app-1', id: 'org-1', name: 'Org One' },
      { applicationId: 'app-2', id: 'org-2', name: 'Org Two' },
    ];
    const captured: Array<{ sql: string; values: readonly PrimitiveValueExpression[] }> = [];
    const pool = createMockPool({
      query: async (statement, values) => {
        // eslint-disable-next-line @silverhand/fp/no-mutating-methods -- collect executed statements
        captured.push({ sql: statement, values });
        return createMockQueryResult(mockRows);
      },
    });
    const query = new ApplicationUserConsentOrganizationsQuery(pool);

    await expect(
      query.findOrganizationsByApplicationIdsAndUserId(['app-1', 'app-2'], 'user-1')
    ).resolves.toEqual(mockRows);

    expect(captured).toHaveLength(1);
    expectSqlAssert(
      captured[0]?.sql ?? '',
      sql`
        select
          "application_user_consent_organizations"."application_id",
          "organizations"."id",
          "organizations"."name"
        from "application_user_consent_organizations"
        inner join "organizations"
          on "application_user_consent_organizations"."organization_id" = "organizations"."id"
        where "application_user_consent_organizations"."user_id" = $1
          and "application_user_consent_organizations"."application_id" = any($2::"varchar"[])
        order by "organizations"."created_at" asc, "organizations"."id" asc
      `.sql
    );
    expect(captured[0]?.values).toEqual(['user-1', ['app-1', 'app-2']]);
  });

  it('deleteByApplicationAndUser() deletes all consented organizations for an application and user', async () => {
    const { pool, captured } = createCapturingPool([{}]);
    const query = new ApplicationUserConsentOrganizationsQuery(pool);

    await query.deleteByApplicationAndUser('app-1', 'user-1');

    expect(captured).toHaveLength(1);
    expectSqlAssert(
      captured[0]?.sql ?? '',
      sql`
        delete from "application_user_consent_organizations"
        where "application_id" = $1
        and "user_id" = $2
      `.sql
    );
    expect(captured[0]?.values).toEqual(['app-1', 'user-1']);
  });
});
