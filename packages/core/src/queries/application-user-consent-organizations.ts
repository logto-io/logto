import {
  ApplicationUserConsentOrganizations,
  Applications,
  Organizations,
  Users,
  type ConsentedOrganizationScopes,
  type ConsentedResourceScopes,
} from '@logto/schemas';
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

class ApplicationUserConsentOrganizationsQuery extends RelationQueries<
  [typeof Applications, typeof Users, typeof Organizations]
> {
  constructor(pool: CommonQueryMethods) {
    super(pool, ApplicationUserConsentOrganizations.table, Applications, Users, Organizations);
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
