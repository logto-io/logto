import { sql } from '@silverhand/slonik';

import type { AlterationScript } from '../lib/types/alteration.js';

const alteration: AlterationScript = {
  up: async (connection) => {
    // Queue writers before updating rows so they can't deadlock with ALTER TABLE. Reads can continue.
    await connection.query(sql`
      set local statement_timeout = 0;
      set local lock_timeout = '3s';
      lock table application_user_consent_organizations in exclusive mode;
    `);

    // Re-consent could update a Grant without refreshing the organization's initial snapshot.
    // Rebuild every approval once, including empty lists and missing snapshots.
    await connection.query(sql`
      with consented_apps as (
        select distinct tenant_id, application_id
        from application_user_consent_organizations
      ), enabled_organization_scopes as (
        select config.tenant_id, config.application_id, jsonb_agg(scope.name order by scope.name) as names
        from application_user_consent_organization_scopes config
        join organization_scopes scope
          on scope.tenant_id = config.tenant_id and scope.id = config.organization_scope_id
        group by config.tenant_id, config.application_id
      ), scopes_by_resource as (
        select config.tenant_id, config.application_id, resource.indicator,
          jsonb_agg(scope.name order by scope.name) as names
        from application_user_consent_organization_resource_scopes config
        join scopes scope on scope.tenant_id = config.tenant_id and scope.id = config.scope_id
        join resources resource on resource.tenant_id = scope.tenant_id and resource.id = scope.resource_id
        group by config.tenant_id, config.application_id, resource.indicator
      ), enabled_resource_scopes as (
        select tenant_id, application_id, jsonb_object_agg(indicator, names) as scopes
        from scopes_by_resource
        group by tenant_id, application_id
      )
      update application_user_consent_organizations consent
      set organization_scopes = coalesce(enabled_organization_scopes.names, '[]'::jsonb),
          resource_scopes = coalesce(enabled_resource_scopes.scopes, '{}'::jsonb)
      from consented_apps
      left join enabled_organization_scopes using (tenant_id, application_id)
      left join enabled_resource_scopes using (tenant_id, application_id)
      where consent.tenant_id = consented_apps.tenant_id
        and consent.application_id = consented_apps.application_id
    `);

    const remaining = await connection.oneFirst<number>(sql`
      select count(*)::int from application_user_consent_organizations
      where organization_scopes is null or resource_scopes is null
    `);
    if (remaining > 0) {
      throw new Error(`Missing scopes on ${remaining} organization consent records`);
    }

    await connection.query(sql`
      alter table application_user_consent_organizations
        drop constraint application_user_consent_organizations__scopes_null_parity,
        alter column organization_scopes set not null,
        alter column organization_scopes set default '[]'::jsonb,
        alter column resource_scopes set not null,
        alter column resource_scopes set default '{}'::jsonb
    `);
  },
  down: async (connection) => {
    // Take ALTER TABLE's lock before checking so no approval can be inserted in between.
    await connection.query(sql`
      set local lock_timeout = '3s';
      lock table application_user_consent_organizations in access exclusive mode;
    `);

    const hasConsents = await connection.oneFirst<boolean>(sql`
      select exists (select 1 from application_user_consent_organizations)
    `);
    if (hasConsents) {
      throw new Error(
        'Cannot roll back while organization consent records exist. Reapplying the backfill could grant permissions without user approval. Deploy a forward fix instead.'
      );
    }

    await connection.query(sql`
      alter table application_user_consent_organizations
        alter column organization_scopes drop not null,
        alter column organization_scopes drop default,
        alter column resource_scopes drop not null,
        alter column resource_scopes drop default,
        add constraint application_user_consent_organizations__scopes_null_parity
          check ((resource_scopes is null) = (organization_scopes is null))
    `);
  },
};

export default alteration;
