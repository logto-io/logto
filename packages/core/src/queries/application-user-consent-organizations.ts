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

const { table, fields } = convertToIdentifiers(ApplicationUserConsentOrganizations);
const users = convertToIdentifiers(Users);

const lockUserQuery = (userId: string) => sql`
  select id
  from ${users.table}
  where ${users.fields.id} = ${userId}
  for update
`;

export type ApplicationUserConsentOrganizationScopes = {
  resourceScopes: ConsentedResourceScopes;
  organizationScopes: ConsentedOrganizationScopes;
};

type InsertApplicationUserConsentOrganization = {
  applicationId: string;
  userId: string;
  organizationId: string;
} & ApplicationUserConsentOrganizationScopes;

type ExistingConsentedScopes = Pick<
  ApplicationUserConsentOrganization,
  'resourceScopes' | 'organizationScopes'
>;

const mergeConsentedScopes = (
  existing: Nullable<ExistingConsentedScopes>,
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

  const resourceIndicators = deduplicate([
    ...Object.keys(baseResourceScopes),
    ...Object.keys(incoming.resourceScopes),
  ]);
  const resourceScopes = Object.fromEntries(
    resourceIndicators
      .map(
        (indicator) =>
          [
            indicator,
            deduplicate([
              ...(baseResourceScopes[indicator] ?? []),
              ...(incoming.resourceScopes[indicator] ?? []),
            ]).toSorted(),
          ] as const
      )
      .filter(([, scopes]) => scopes.length > 0)
  );

  return { organizationScopes, resourceScopes };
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
      order by ${applications.fields.name}, ${applications.fields.id}
    `);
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

  /** Get a user's consented organization records for an application, optionally for one organization. */
  async findConsents(
    applicationId: string,
    userId: string,
    organizationId?: string
  ): Promise<readonly ApplicationUserConsentOrganization[]> {
    return this.pool.any<ApplicationUserConsentOrganization>(sql`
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

  /** Insert or merge consented organization and API resource scopes for one relation, using `legacyNullFallback` as the merge base for legacy `(NULL, NULL)` rows. */
  async upsertConsentedScopes(
    data: InsertApplicationUserConsentOrganization,
    legacyNullFallback: ApplicationUserConsentOrganizationScopes
  ) {
    const { applicationId, userId, organizationId } = data;

    return this.pool.transaction(async (transaction) => {
      await transaction.query(lockUserQuery(userId));

      const existing = await transaction.maybeOne<ExistingConsentedScopes>(sql`
        select ${fields.resourceScopes}, ${fields.organizationScopes}
        from ${table}
        where ${fields.applicationId} = ${applicationId}
        and ${fields.userId} = ${userId}
        and ${fields.organizationId} = ${organizationId}
        for update
      `);

      const { resourceScopes, organizationScopes } = mergeConsentedScopes(
        existing,
        data,
        legacyNullFallback
      );

      await transaction.query(sql`
        insert into ${table} (
          ${fields.applicationId},
          ${fields.userId},
          ${fields.organizationId},
          ${fields.resourceScopes},
          ${fields.organizationScopes}
        ) values (
          ${applicationId},
          ${userId},
          ${organizationId},
          ${sql.jsonb(resourceScopes)},
          ${sql.jsonb(organizationScopes)}
        )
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
