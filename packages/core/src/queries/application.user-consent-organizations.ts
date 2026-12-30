import {
  ApplicationUserConsentOrganizations,
  Applications,
  Organizations,
  Users,
  type ApplicationUserConsentOrganization,
  type ConsentedOrganizationScopes,
  type ConsentedResourceScopes,
  type UserApplicationConsent,
} from '@logto/schemas';
import { deduplicate, type Nullable } from '@silverhand/essentials';
import { sql, type CommonQueryMethods } from '@silverhand/slonik';

import RelationQueries from '#src/utils/RelationQueries.js';
import { conditionalSql, convertToIdentifiers } from '#src/utils/sql.js';

import { lockUserQuery, mergeConsentedResourceScopes } from './application.user-consent-utils.js';

const { table, fields } = convertToIdentifiers(ApplicationUserConsentOrganizations);

export type ApplicationUserConsentOrganizationScopes = {
  resourceScopes: ConsentedResourceScopes;
  organizationScopes: ConsentedOrganizationScopes;
};

// Until the backfill has run everywhere, reads may still return legacy rows with NULL scopes.
export type OrganizationConsentRow = Omit<
  ApplicationUserConsentOrganization,
  keyof ApplicationUserConsentOrganizationScopes
> & {
  resourceScopes: Nullable<ConsentedResourceScopes>;
  organizationScopes: Nullable<ConsentedOrganizationScopes>;
};

type InsertApplicationUserConsentOrganization = {
  applicationId: string;
  userId: string;
  organizationId: string;
} & ApplicationUserConsentOrganizationScopes;

type ExistingConsentedScopes = Pick<
  OrganizationConsentRow,
  'organizationId' | 'resourceScopes' | 'organizationScopes'
>;

const mergeConsentedScopes = (
  existing: ExistingConsentedScopes | undefined,
  incoming: ApplicationUserConsentOrganizationScopes,
  legacyNullFallback: ApplicationUserConsentOrganizationScopes
): ApplicationUserConsentOrganizationScopes => {
  const baseOrganizationScopes = existing
    ? (existing.organizationScopes ?? legacyNullFallback.organizationScopes)
    : [];
  const baseResourceScopes = existing
    ? (existing.resourceScopes ?? legacyNullFallback.resourceScopes)
    : {};

  const organizationScopes = deduplicate([
    ...baseOrganizationScopes,
    ...incoming.organizationScopes,
  ]).toSorted();

  return {
    organizationScopes,
    resourceScopes: mergeConsentedResourceScopes(baseResourceScopes, incoming.resourceScopes),
  };
};

class ApplicationUserConsentOrganizationsQuery extends RelationQueries<
  [typeof Applications, typeof Users, typeof Organizations]
> {
  constructor(pool: CommonQueryMethods) {
    super(pool, ApplicationUserConsentOrganizations.table, Applications, Users, Organizations);
  }

  /** Organization consent belongs to the user and application, even after the last grant expires. */
  async findApplicationConsentsByUserId(userId: string) {
    const applications = convertToIdentifiers(Applications, true);
    const organizations = convertToIdentifiers(Organizations, true);

    return this.pool.any<UserApplicationConsent>(sql`
      select
        json_build_object('id', ${applications.fields.id}, 'name', ${applications.fields.name}) as application,
        json_agg(
          json_build_object('id', ${organizations.fields.id}, 'name', ${organizations.fields.name})
          order by ${organizations.fields.name}, ${organizations.fields.id}
        ) as organizations
      from ${table}
      join ${applications.table} on ${fields.applicationId} = ${applications.fields.id}
      join ${organizations.table} on ${fields.organizationId} = ${organizations.fields.id}
      where ${fields.userId} = ${userId} and ${applications.fields.isThirdParty}
      group by ${applications.fields.id}, ${applications.fields.name}
    `);
  }

  /** Get a user's consented organization record for an application by primary key. */
  async findConsent(applicationId: string, userId: string, organizationId: string) {
    return this.pool.maybeOne<OrganizationConsentRow>(sql`
      select ${sql.join(Object.values(fields), sql`, `)}
      from ${table}
      where ${fields.applicationId} = ${applicationId}
      and ${fields.userId} = ${userId}
      and ${fields.organizationId} = ${organizationId}
    `);
  }

  /** Get a user's consented organization records for an application, optionally for one organization. */
  async findConsents(
    applicationId: string,
    userId: string,
    organizationId?: string
  ): Promise<readonly OrganizationConsentRow[]> {
    return this.pool.any<OrganizationConsentRow>(sql`
      select ${sql.join(Object.values(fields), sql`, `)}
      from ${table}
      where ${fields.applicationId} = ${applicationId}
      and ${fields.userId} = ${userId}
      ${conditionalSql(organizationId, (value) => sql`and ${fields.organizationId} = ${value}`)}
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

  /** Merge each selected organization's scopes atomically, using the fallback only for legacy rows. */
  async upsertConsentedScopes(
    data: Omit<InsertApplicationUserConsentOrganization, 'organizationId'> & {
      organizationIds: readonly string[];
    },
    legacyNullFallback: ApplicationUserConsentOrganizationScopes
  ) {
    const { applicationId, userId } = data;
    const organizationIds = [...new Set(data.organizationIds)];

    if (organizationIds.length === 0) {
      return;
    }

    return this.pool.transaction(async (transaction) => {
      await transaction.query(lockUserQuery(userId));

      const existing = await transaction.any<ExistingConsentedScopes>(sql`
        select ${fields.organizationId}, ${fields.resourceScopes}, ${fields.organizationScopes}
        from ${table}
        where ${fields.applicationId} = ${applicationId}
        and ${fields.userId} = ${userId}
        and ${fields.organizationId} = any(${sql.array(organizationIds, 'varchar')})
        for update
      `);
      const byOrganization = new Map(existing.map((row) => [row.organizationId, row]));
      const values = organizationIds.map((organizationId) => {
        const { resourceScopes, organizationScopes } = mergeConsentedScopes(
          byOrganization.get(organizationId),
          data,
          legacyNullFallback
        );

        return sql`(${applicationId}, ${userId}, ${organizationId}, ${sql.jsonb(
          resourceScopes
        )}, ${sql.jsonb(organizationScopes)})`;
      });

      await transaction.query(sql`
        insert into ${table} (
          ${fields.applicationId},
          ${fields.userId},
          ${fields.organizationId},
          ${fields.resourceScopes},
          ${fields.organizationScopes}
        ) values ${sql.join(values, sql`, `)}
        on conflict (
          ${fields.tenantId},
          ${fields.applicationId},
          ${fields.organizationId},
          ${fields.userId}
        ) do update set
          ${fields.resourceScopes} = excluded.${fields.resourceScopes},
          ${fields.organizationScopes} = excluded.${fields.organizationScopes}
      `);
    });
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
      await transaction.query(lockUserQuery(userId));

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

  async deleteAllByApplicationAndUser(applicationId: string, userId: string) {
    return this.pool.transaction(async (transaction) => {
      await transaction.query(lockUserQuery(userId));
      await transaction.query(sql`
        delete from ${table}
        where ${fields.applicationId} = ${applicationId}
        and ${fields.userId} = ${userId}
      `);
    });
  }
}

export default ApplicationUserConsentOrganizationsQuery;
