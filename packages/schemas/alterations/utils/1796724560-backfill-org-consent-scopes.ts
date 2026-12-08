import { type CommonQueryMethods, sql } from '@silverhand/slonik';

/**
 * Backfills legacy `NULL` `organization_scopes` and `resource_scopes` rows in
 * `application_user_consent_organizations` from each application's currently enabled
 * organization-level scope configuration, verifies zero `NULL` rows remain, drops the
 * temporary null-parity constraint, and tightens both columns to `NOT NULL DEFAULT`.
 *
 * Must run inside an alteration `up` transaction so the backfill, verification, and
 * constraint tightening commit atomically.
 */
export const backfillOrgConsentScopesUp = async (connection: CommonQueryMethods) => {
  await connection.query(sql`set local statement_timeout = 0;`);

  await connection.query(sql`
    with target_apps as (
      select distinct tenant_id, application_id
      from application_user_consent_organizations
      where organization_scopes is null
    ),
    app_org_scopes as (
      select
        aucos.tenant_id,
        aucos.application_id,
        jsonb_agg(distinct os.name order by os.name) as organization_scopes
      from target_apps
      inner join application_user_consent_organization_scopes as aucos
        on aucos.tenant_id = target_apps.tenant_id
        and aucos.application_id = target_apps.application_id
      inner join organization_scopes as os
        on os.tenant_id = aucos.tenant_id
        and os.id = aucos.organization_scope_id
      group by aucos.tenant_id, aucos.application_id
    ),
    app_resource_scope_groups as (
      select
        aucors.tenant_id,
        aucors.application_id,
        r.indicator,
        jsonb_agg(distinct s.name order by s.name) as scope_names
      from target_apps
      inner join application_user_consent_organization_resource_scopes as aucors
        on aucors.tenant_id = target_apps.tenant_id
        and aucors.application_id = target_apps.application_id
      inner join scopes as s
        on s.tenant_id = aucors.tenant_id
        and s.id = aucors.scope_id
      inner join resources as r
        on r.tenant_id = s.tenant_id
        and r.id = s.resource_id
      group by aucors.tenant_id, aucors.application_id, r.indicator
    ),
    app_resource_scopes as (
      select
        tenant_id,
        application_id,
        jsonb_object_agg(indicator, scope_names) as resource_scopes
      from app_resource_scope_groups
      group by tenant_id, application_id
    ),
    backfill_scopes as (
      select
        target_apps.tenant_id,
        target_apps.application_id,
        coalesce(app_org_scopes.organization_scopes, '[]'::jsonb) as organization_scopes,
        coalesce(app_resource_scopes.resource_scopes, '{}'::jsonb) as resource_scopes
      from target_apps
      left join app_org_scopes
        on app_org_scopes.tenant_id = target_apps.tenant_id
        and app_org_scopes.application_id = target_apps.application_id
      left join app_resource_scopes
        on app_resource_scopes.tenant_id = target_apps.tenant_id
        and app_resource_scopes.application_id = target_apps.application_id
    )
    update application_user_consent_organizations as target
    set
      organization_scopes = backfill_scopes.organization_scopes,
      resource_scopes = backfill_scopes.resource_scopes
    from backfill_scopes
    where target.tenant_id = backfill_scopes.tenant_id
      and target.application_id = backfill_scopes.application_id
      and target.organization_scopes is null;
  `);

  const { count } = await connection.one<{ count: number | string }>(sql`
    select count(*) as count
    from application_user_consent_organizations
    where organization_scopes is null
      or resource_scopes is null;
  `);

  if (Number(count) > 0) {
    throw new Error(
      `${count} rows in application_user_consent_organizations still have null organization_scopes or resource_scopes after backfill.`
    );
  }

  await connection.query(sql`
    alter table application_user_consent_organizations
      drop constraint application_user_consent_organizations__scopes_null_parity,
      alter column resource_scopes set default '{}'::jsonb,
      alter column resource_scopes set not null,
      alter column organization_scopes set default '[]'::jsonb,
      alter column organization_scopes set not null;
  `);
};

/** Reverts the NOT NULL / DEFAULT constraints and restores the temporary null-parity CHECK constraint. */
export const backfillOrgConsentScopesDown = async (connection: CommonQueryMethods) => {
  await connection.query(sql`
    alter table application_user_consent_organizations
      alter column resource_scopes drop not null,
      alter column resource_scopes drop default,
      alter column organization_scopes drop not null,
      alter column organization_scopes drop default,
      add constraint application_user_consent_organizations__scopes_null_parity
        check ((resource_scopes is null) = (organization_scopes is null));
  `);
};
