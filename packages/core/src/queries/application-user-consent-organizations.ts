import {
  ApplicationUserConsentOrganizations,
  Applications,
  Organizations,
  Users,
  type ApplicationUserConsentOrganization,
  type ConsentedOrganizationScopes,
  type ConsentedResourceScopes,
} from '@logto/schemas';
import { sql, type CommonQueryMethods } from '@silverhand/slonik';

import RelationQueries from '#src/utils/RelationQueries.js';
import { conditionalSql, convertToIdentifiers } from '#src/utils/sql.js';

const { table, fields } = convertToIdentifiers(ApplicationUserConsentOrganizations);
const users = convertToIdentifiers(Users);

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

  /** Get a user's consented organization record for an application by primary key. */
  async findConsent(applicationId: string, userId: string, organizationId: string) {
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
    const rows = await this.pool.any<{ organizationId: string }>(sql`
      select ${fields.organizationId}
      from ${table}
      where ${fields.applicationId} = ${applicationId}
      and ${fields.userId} = ${userId}
      ${conditionalSql(organizationId, (value) => sql`and ${fields.organizationId} = ${value}`)}
    `);

    return rows.map(({ organizationId }) => organizationId);
  }

  /** Insert consented organizations with paired non-NULL scope JSONB values (`on conflict do nothing`). */
  override async insert(...data: readonly InsertApplicationUserConsentOrganization[]) {
    if (data.length === 0) {
      return;
    }

    return this.pool.query(sql`
      insert into ${table} (
        ${fields.applicationId},
        ${fields.userId},
        ${fields.organizationId},
        ${fields.resourceScopes},
        ${fields.organizationScopes}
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
        delete from ${table}
        where ${fields.applicationId} = ${applicationId}
        and ${fields.userId} = ${userId}
        and not (${fields.organizationId} = any(${sql.array(organizationIds, 'varchar')}))
      `);

      if (organizationIds.length === 0) {
        return;
      }

      // Insert newly added relations; existing retained rows and duplicate input ids are ignored on conflict
      await transaction.query(sql`
        insert into ${table} (
          ${fields.applicationId},
          ${fields.organizationId},
          ${fields.userId},
          ${fields.resourceScopes},
          ${fields.organizationScopes}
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
