import { ApplicationUserConsentUsers, type ApplicationUserConsentUser } from '@logto/schemas';
import { sql, type CommonQueryMethods } from '@silverhand/slonik';

import { convertToIdentifiers } from '#src/utils/sql.js';

import { lockUserQuery, mergeConsentedResourceScopes } from './application-user-consent-utils.js';

const { table, fields } = convertToIdentifiers(ApplicationUserConsentUsers);

const findConsentQuery = (applicationId: string, userId: string) => sql`
  select ${sql.join(Object.values(fields), sql`, `)}
  from ${table}
  where ${fields.applicationId} = ${applicationId} and ${fields.userId} = ${userId}
`;

export const createApplicationUserConsentUserQueries = (pool: CommonQueryMethods) => {
  /** An older session's Grant stays on the legacy rules even after another session consents. */
  const findConsent = async (applicationId: string, userId: string, grantIssuedAt?: number) => {
    const consent = await pool.maybeOne<ApplicationUserConsentUser>(
      findConsentQuery(applicationId, userId)
    );

    return consent &&
      grantIssuedAt !== undefined &&
      grantIssuedAt < Math.floor(consent.createdAt / 1000)
      ? null
      : consent;
  };

  const upsertConsentedScopes = async ({
    applicationId,
    userId,
    resourceScopes,
  }: Pick<ApplicationUserConsentUser, 'applicationId' | 'userId' | 'resourceScopes'>) =>
    pool.transaction(async (transaction) => {
      await transaction.query(lockUserQuery(userId));
      const existing = await transaction.maybeOne<ApplicationUserConsentUser>(sql`
        ${findConsentQuery(applicationId, userId)} for update
      `);
      const merged = mergeConsentedResourceScopes(existing?.resourceScopes ?? {}, resourceScopes);

      // Match oidc-provider's clock and second precision. The first approval is the cutoff forever.
      await transaction.query(sql`
        insert into ${table} (
          ${fields.applicationId}, ${fields.userId}, ${fields.resourceScopes}, ${fields.createdAt}
        ) values (
          ${applicationId}, ${userId}, ${sql.jsonb(merged)}, to_timestamp(${Math.floor(Date.now() / 1000)})
        )
        on conflict (${fields.tenantId}, ${fields.applicationId}, ${fields.userId})
        do update set ${fields.resourceScopes} = excluded.${fields.resourceScopes}
      `);
    });

  const deleteConsent = async (applicationId: string, userId: string) => {
    await pool.query(sql`
      delete from ${table}
      where ${fields.applicationId} = ${applicationId} and ${fields.userId} = ${userId}
    `);
  };

  return { findConsent, upsertConsentedScopes, deleteConsent };
};
