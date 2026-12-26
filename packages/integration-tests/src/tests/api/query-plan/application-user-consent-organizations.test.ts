import { defaultTenantId } from '@logto/schemas';
import { assertEnv } from '@silverhand/essentials';
import {
  createInterceptorsPreset,
  createPool,
  sql,
  type DatabasePoolConnection,
} from '@silverhand/slonik';

import { expectIndexCondition, explainAsTenant } from '#src/helpers/query-plan.js';
import { devFeatureTest } from '#src/utils.js';

// Mirrors `findApplicationConsentsByUserId` in core.
const applicationConsentsStatement = sql`
  select
    json_build_object('id', applications.id, 'name', applications.name) as application,
    json_agg(
      json_build_object('id', organizations.id, 'name', organizations.name)
      order by organizations.name, organizations.id
    ) as organizations
  from application_user_consent_organizations
  join applications on application_id = applications.id
  join organizations on organization_id = organizations.id
  where user_id = ${'qp-engineer-1'} and applications.is_third_party
  group by applications.id, applications.name
  order by applications.name, applications.id
`;

// Mirrors `userConsentUsers.findApplicationsByUserId` in core.
const userConsentsStatement = sql`
  select applications.id, applications.name
  from application_user_consent_users
  join applications on application_id = applications.id
  where user_id = ${'qp-engineer-1'} and applications.is_third_party
`;

const seedRows = async (connection: DatabasePoolConnection) => {
  await connection.query(sql`
    insert into organizations (tenant_id, id, name)
    values (${defaultTenantId}, 'qp-engineering', 'Engineering')
  `);
  // Each engineer has consented to only two of the tenant's many third-party apps.
  await connection.query(sql`
    with engineers as (
      insert into users (tenant_id, id)
      select ${defaultTenantId}, 'qp-engineer-' || member_number
      from generate_series(1, 256) as member_number
      returning id
    ), members as (
      insert into organization_user_relations (tenant_id, organization_id, user_id)
      select ${defaultTenantId}, 'qp-engineering', id from engineers
      returning organization_id, user_id
    ), apps as (
      insert into applications (tenant_id, id, name, secret, type, oidc_client_metadata, is_third_party)
      select ${defaultTenantId}, 'qp-wiki-' || app_number, 'Wiki ' || app_number, '', 'SPA', '{}', true
      from generate_series(1, 256) as app_number
      returning id
    )
    insert into application_user_consent_organizations (tenant_id, application_id, organization_id, user_id)
    select ${defaultTenantId}, apps.id, members.organization_id, members.user_id
    from members cross join apps
    where apps.id in ('qp-wiki-1', 'qp-wiki-2')
  `);
  await connection.query(sql`
    insert into application_user_consent_users (tenant_id, application_id, user_id, resource_scopes, created_at)
    select tenant_id, application_id, user_id, '{}', now()
    from application_user_consent_organizations
    where tenant_id = ${defaultTenantId} and organization_id = 'qp-engineering'
  `);
  // Without fresh app statistics, the planner can underestimate the cost of probing the primary key per app.
  await connection.query(
    sql`analyze applications, application_user_consent_organizations, application_user_consent_users`
  );
};

// DEV: Incremental organization consent
devFeatureTest.it.each([
  {
    statement: applicationConsentsStatement,
    index: 'application_user_consent_organizations__user_id',
  },
  { statement: userConsentsStatement, index: 'application_user_consent_users__user_id' },
])(
  'uses $index for cross-application consents under the tenant role',
  async ({ statement, index }) => {
    const pool = await createPool(assertEnv('DB_URL'), {
      interceptors: createInterceptorsPreset(),
    });

    try {
      const plan = await explainAsTenant(pool, defaultTenantId, statement, seedRows);

      // The primary key can also list user_id in Index Cond despite intervening columns.
      expect(plan.join('\n')).toContain(`using ${index} on `);
      expectIndexCondition(plan, 'user_id');
    } finally {
      await pool.end();
    }
  }
);
