import {
  ApplicationUserConsentOrganizations,
  Applications,
  Organizations,
  Users,
  type ApplicationUserConsentOrganization,
  type ConsentedOrganizationScopes,
  type ConsentedResourceScopes,
} from '@logto/schemas';
import { deduplicate, type Nullable } from '@silverhand/essentials';
import { sql, type CommonQueryMethods } from '@silverhand/slonik';

import RelationQueries from '#src/utils/RelationQueries.js';
import { conditionalSql, convertToIdentifiers } from '#src/utils/sql.js';

export type ApplicationUserConsentOrganizationScopes = {
  resourceScopes: ConsentedResourceScopes;
  organizationScopes: ConsentedOrganizationScopes;
};

export type ApplicationUserConsentOrganizationSummary = {
  applicationId: string;
  id: string;
  name: string;
};

type InsertApplicationUserConsentOrganization = {
  applicationId: string;
  userId: string;
  organizationId: string;
} & ApplicationUserConsentOrganizationScopes;

const normalizeConsentedScopes = ({
  resourceScopes,
  organizationScopes,
}: ApplicationUserConsentOrganizationScopes): ApplicationUserConsentOrganizationScopes => ({
  organizationScopes: deduplicate(organizationScopes),
  resourceScopes: Object.fromEntries(
    Object.entries(resourceScopes)
      .map(([indicator, scopes]) => [indicator, deduplicate(scopes)] as const)
      .filter(([, scopes]) => scopes.length > 0)
  ),
});

class ApplicationUserConsentOrganizationsQuery extends RelationQueries<
  [typeof Applications, typeof Users, typeof Organizations]
> {
  constructor(pool: CommonQueryMethods) {
    super(pool, ApplicationUserConsentOrganizations.table, Applications, Users, Organizations);
  }

  async findConsent({
    applicationId,
    userId,
    organizationId,
  }: {
    applicationId: string;
    userId: string;
    organizationId: string;
  }): Promise<Nullable<ApplicationUserConsentOrganization>> {
    const { table, fields } = convertToIdentifiers(ApplicationUserConsentOrganizations);

    return this.pool.maybeOne<ApplicationUserConsentOrganization>(sql`
      select ${sql.join(Object.values(fields), sql`, `)}
      from ${table}
      where ${fields.applicationId} = ${applicationId}
      and ${fields.userId} = ${userId}
      and ${fields.organizationId} = ${organizationId}
    `);
  }

  /** Get the organization IDs consented by a user for an application. */
  async findOrganizationIds(
    applicationId: string,
    userId: string,
    organizationId?: string
  ): Promise<readonly string[]> {
    const relations = convertToIdentifiers(ApplicationUserConsentOrganizations);
    const rows = await this.pool.any<{ organizationId: string }>(sql`
      select ${relations.fields.organizationId}
      from ${relations.table}
      where ${relations.fields.applicationId} = ${applicationId}
      and ${relations.fields.userId} = ${userId}
      ${conditionalSql(organizationId, (value) => sql`and ${relations.fields.organizationId} = ${value}`)}
    `);

    return rows.map(({ organizationId }) => organizationId);
  }

  /**
   * Batch-fetch consented organizations (`id`, `name`) for a user across multiple applications.
   * Uses plain-column predicates only so tenant RLS queries can use table indexes.
   */
  async findOrganizationsByApplicationIdsAndUserId(
    applicationIds: readonly string[],
    userId: string
  ): Promise<readonly ApplicationUserConsentOrganizationSummary[]> {
    if (applicationIds.length === 0) {
      return [];
    }

    const relations = convertToIdentifiers(ApplicationUserConsentOrganizations, true);
    const organizations = convertToIdentifiers(Organizations, true);

    return this.pool.any<ApplicationUserConsentOrganizationSummary>(sql`
      select
        ${relations.fields.applicationId},
        ${organizations.fields.id},
        ${organizations.fields.name}
      from ${relations.table}
      inner join ${organizations.table}
        on ${relations.fields.organizationId} = ${organizations.fields.id}
      where ${relations.fields.userId} = ${userId}
        and ${relations.fields.applicationId} = any(${sql.array(applicationIds, 'varchar')})
      order by ${organizations.fields.createdAt} asc, ${organizations.fields.id} asc
    `);
  }

  /** Delete all consented organization records for a user on an application. */
  async deleteByApplicationAndUser(applicationId: string, userId: string) {
    const relations = convertToIdentifiers(ApplicationUserConsentOrganizations);

    await this.pool.query(sql`
      delete from ${relations.table}
      where ${relations.fields.applicationId} = ${applicationId}
      and ${relations.fields.userId} = ${userId}
    `);
  }

  /** Insert consented organizations with paired non-NULL scope JSONB values (`on conflict do nothing`). */
  override async insert(...data: readonly InsertApplicationUserConsentOrganization[]) {
    if (data.length === 0) {
      return;
    }

    const relations = convertToIdentifiers(ApplicationUserConsentOrganizations);

    return this.pool.query(sql`
      insert into ${relations.table} (
        ${relations.fields.applicationId},
        ${relations.fields.userId},
        ${relations.fields.organizationId},
        ${relations.fields.resourceScopes},
        ${relations.fields.organizationScopes}
      ) values ${sql.join(
        data.map(
          ({ applicationId, userId, organizationId, resourceScopes, organizationScopes }) =>
            sql`(${applicationId}, ${userId}, ${organizationId}, ${sql.jsonb(
              resourceScopes
            )}, ${sql.jsonb(organizationScopes)})`
        ),
        sql`, `
      )}
      on conflict do nothing
    `);
  }

  /**
   * Insert or atomically merge consented organization scopes and API resource scopes for one
   * `(applicationId, userId, organizationId)` relation.
   *
   * Always writes paired non-NULL JSONB values to satisfy the null-parity check constraint.
   * When an existing legacy `(NULL, NULL)` row is updated during transition, optional
   * `legacyNullFallback` scopes are coalesced before merging; otherwise `[]` / `{}` are used.
   */
  async upsertConsentedScopes(
    data: InsertApplicationUserConsentOrganization,
    // DEV: Incremental organization consent
    legacyNullFallback?: ApplicationUserConsentOrganizationScopes
  ) {
    const { applicationId, userId, organizationId } = data;
    const { organizationScopes, resourceScopes } = normalizeConsentedScopes(data);
    const fallback = normalizeConsentedScopes(
      legacyNullFallback ?? { organizationScopes: [], resourceScopes: {} }
    );
    const relations = convertToIdentifiers(ApplicationUserConsentOrganizations);

    return this.pool.query(sql`
      insert into ${relations.table} (
        ${relations.fields.applicationId},
        ${relations.fields.userId},
        ${relations.fields.organizationId},
        ${relations.fields.resourceScopes},
        ${relations.fields.organizationScopes}
      ) values (
        ${applicationId},
        ${userId},
        ${organizationId},
        ${sql.jsonb(resourceScopes)},
        ${sql.jsonb(organizationScopes)}
      )
      on conflict (
        ${relations.fields.tenantId},
        ${relations.fields.applicationId},
        ${relations.fields.organizationId},
        ${relations.fields.userId}
      ) do update set
        ${relations.fields.organizationScopes} = coalesce(
          (
            select jsonb_agg(scope order by scope)
            from (
              select existing_scope.scope
              from jsonb_array_elements_text(
                coalesce(
                  ${relations.table}.${relations.fields.organizationScopes},
                  ${sql.jsonb(fallback.organizationScopes)}
                )
              ) as existing_scope(scope)
              union
              select excluded_scope.scope
              from jsonb_array_elements_text(
                excluded.${relations.fields.organizationScopes}
              ) as excluded_scope(scope)
            ) as merged_organization_scopes
          ),
          '[]'::jsonb
        ),
        ${relations.fields.resourceScopes} = coalesce(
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
                    ${relations.table}.${relations.fields.resourceScopes},
                    ${sql.jsonb(fallback.resourceScopes)}
                  )
                ) as existing_entry
                cross join lateral jsonb_array_elements_text(
                  existing_entry.value
                ) as existing_scope(scope)
                union
                select excluded_entry.key as indicator, excluded_scope.scope
                from jsonb_each(excluded.${relations.fields.resourceScopes}) as excluded_entry
                cross join lateral jsonb_array_elements_text(
                  excluded_entry.value
                ) as excluded_scope(scope)
              ) as merged_resource_scopes
              group by indicator
            ) as grouped_resource_scopes
          ),
          '{}'::jsonb
        )
    `);
  }

  /**
   * Replace the organizations of a user consented for the application.
   *
   * Deletes deselected organization rows and inserts newly added rows (`on conflict do nothing`),
   * preserving existing `resource_scopes` and `organization_scopes` on retained rows.
   */
  async replace(
    applicationId: string,
    userId: string,
    organizationIds: readonly string[],
    { resourceScopes, organizationScopes }: ApplicationUserConsentOrganizationScopes
  ) {
    const users = convertToIdentifiers(Users);
    const relations = convertToIdentifiers(ApplicationUserConsentOrganizations);

    return this.pool.transaction(async (transaction) => {
      // Lock user
      await transaction.query(sql`
        select id
        from ${users.table}
        where ${users.fields.id} = ${userId}
        for update
      `);

      // Delete removed relations while keeping retained rows and their consented scopes intact
      await transaction.query(sql`
        delete from ${relations.table}
        where ${relations.fields.applicationId} = ${applicationId}
        and ${relations.fields.userId} = ${userId}
        and not (${relations.fields.organizationId} = any(${sql.array(organizationIds, 'varchar')}))
      `);

      if (organizationIds.length === 0) {
        return;
      }

      // Insert newly added relations; existing retained rows and duplicate input ids are ignored on conflict
      await transaction.query(sql`
        insert into ${relations.table} (
          ${relations.fields.applicationId},
          ${relations.fields.organizationId},
          ${relations.fields.userId},
          ${relations.fields.resourceScopes},
          ${relations.fields.organizationScopes}
        ) values ${sql.join(
          organizationIds.map(
            (organizationId) =>
              sql`(${applicationId}, ${organizationId}, ${userId}, ${sql.jsonb(
                resourceScopes
              )}, ${sql.jsonb(organizationScopes)})`
          ),
          sql`, `
        )}
        on conflict do nothing
      `);
    });
  }
}

export default ApplicationUserConsentOrganizationsQuery;
