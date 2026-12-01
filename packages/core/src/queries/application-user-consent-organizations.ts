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

  /** Replace the organizations of a user consented for the application */
  async replace(applicationId: string, userId: string, organizationIds: string[]) {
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

      // Delete existing relations
      await transaction.query(sql`
        delete from ${relations.table}
        where ${relations.fields.applicationId} = ${applicationId}
        and ${relations.fields.userId} = ${userId}
      `);

      // Insert new relations
      if (organizationIds.length === 0) {
        return;
      }

      await transaction.query(sql`
        insert into ${relations.table} (
          ${relations.fields.applicationId},
          ${relations.fields.organizationId},
          ${relations.fields.userId}
        ) values ${sql.join(
          organizationIds.map(
            (organizationId) => sql`(${applicationId}, ${organizationId}, ${userId})`
          ),
          sql`, `
        )}
      `);
    });
  }
}

export default ApplicationUserConsentOrganizationsQuery;
