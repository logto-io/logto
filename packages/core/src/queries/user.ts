/* eslint-disable max-lines */
import type { User, CreateUser } from '@logto/schemas';
import { MfaFactor, Users, UserSsoIdentities } from '@logto/schemas';
import { PhoneNumberParser } from '@logto/shared';
import { cond, conditionalArray, type Nullable, pick } from '@silverhand/essentials';
import type { CommonQueryMethods } from '@silverhand/slonik';
import { sql } from '@silverhand/slonik';

import { buildUpdateWhereWithPool } from '#src/database/update-where.js';
import { DeletionError, UpdateError } from '#src/errors/SlonikError/index.js';
import type { Search } from '#src/utils/search.js';
import { buildConditionsFromSearch } from '#src/utils/search.js';
import type { OmitAutoSetFields } from '#src/utils/sql.js';
import { conditionalSql, convertToIdentifiers } from '#src/utils/sql.js';
import { validatePhoneNumber } from '#src/utils/user.js';

import { buildInsertIntoWithPool } from '../database/insert-into.js';

const { table, fields } = convertToIdentifiers(Users);

const lowerCaseEachCodePoint = (value: string) =>
  Array.from(value, (character) => character.toLowerCase()).join('');

/**
 * Whether two email addresses are equal ignoring letter case. Lower-casing the whole address and
 * lower-casing each code point on its own differ for a word-final `Σ`, and mail libraries and IDNA
 * each use one of them, so both must agree.
 */
const isSameEmailIgnoringCase = (left: string, right: string) =>
  left.toLowerCase() === right.toLowerCase() &&
  lowerCaseEachCodePoint(left) === lowerCaseEachCodePoint(right);

const normalizeUpdateUserSet = (set: Partial<OmitAutoSetFields<CreateUser>>) => {
  if (set.primaryPhone) {
    validatePhoneNumber(set.primaryPhone);
  }

  return {
    ...set,
    ...cond(
      set.primaryPhone && {
        primaryPhone: new PhoneNumberParser(set.primaryPhone).internationalNumber,
      }
    ),
  };
};

/**
 * The conditions that connected with `and` operator for finding users. It supports the
 * following:
 *
 * - `search`: The search conditions. It can be combined with various search fields and
 * match modes.
 * - `relation`: The relation conditions. It can be used to find users that have or don't
 * have a relation with another table. Note that the relation field is the raw field name
 * in the database, not the camel case one.
 * - `identity`: The exact external identity condition. Social identities are matched by connector
 * target and social user ID; enterprise SSO identities are matched by issuer and identity ID.
 * - `customData`: The raw JSON object strings to match against `users.custom_data` using JSONB
 * containment (`@>`). Values within one object are combined with AND, multiple values are
 * combined with OR, and the whole condition is combined with other conditions using AND.
 *
 * @example
 * ```ts
 * // Find users that have a relation with the table `foo` and the field `bar` is `baz`.
 * { relation: { table: 'foo', field: 'bar', value: 'baz', type: 'exists' } }
 * ```
 * @see {@link Search} for more information about the search conditions.
 */
export type UserConditions = {
  search?: Search;
  identity?: {
    type: 'social' | 'sso';
    provider: string;
    identityId: string;
  };
  relation?: {
    table: string;
    field: string;
    value: string;
    type: 'exists' | 'not exists';
  };
  customData?: readonly string[];
};

/**
 * The schema field keys that can be used for searching users. For the actual field names,
 * see {@link Users.fields} and {@link userSearchFields}.
 */
export const userSearchKeys = Object.freeze([
  'id',
  'primaryEmail',
  'primaryPhone',
  'username',
  'name',
] satisfies Array<keyof User>);

/**
 * The actual database field names that can be used for searching users. For the schema field
 * keys, see {@link userSearchKeys}.
 */
export const userSearchFields = Object.freeze(Object.values(pick(Users.fields, ...userSearchKeys)));

export const createUserQueries = (pool: CommonQueryMethods) => {
  const findUserByUsername = async (username: string, caseSensitive: boolean) =>
    pool.maybeOne<User>(sql`
      select ${sql.join(Object.values(fields), sql`,`)}
      from ${table}
      ${
        caseSensitive
          ? sql`where ${fields.username}=${username}`
          : sql`where ${fields.usernameLower}=lower(${username})`
      }
    `);

  const findUserByEmail = async (email: string) => {
    const user = await pool.maybeOne<User>(sql`
      select ${sql.join(Object.values(fields), sql`,`)}
      from ${table}
      where ${fields.primaryEmailLower}=lower(${email})
    `);

    // The database `lower()` depends on its locale and can fold letters that Unicode lower-casing
    // keeps apart, such as `İ` (U+0130) into `i`.
    return user?.primaryEmail && isSameEmailIgnoringCase(user.primaryEmail, email) ? user : null;
  };

  /**
   * Find user by phone with exact match.
   */
  const findUserByPhone = async (phone: string) =>
    pool.maybeOne<User>(sql`
      select ${sql.join(Object.values(fields), sql`,`)}
      from ${table}
      where ${fields.primaryPhone}=${phone}
    `);

  /**
   * Find user by phone with normalized match.
   *
   * @remarks
   * In some countries, local phone numbers are often entered with a leading '0'.
   * However, in the international format that includes the country code, this leading '0' should be removed.
   * The previous implementation did not handle this correctly, causing the combination of country code + 0 + local number
   *  to be treated as different from country code + local number in the Logto system.
   * Both formats should be considered the same phone number.
   *
   * To address this, this function will:
   *
   * 1. Normalize the input phone number by separating it into a standard country code and a local number without the leading '0'.
   * 2. Query the user by the phone number both with and without the leading '0'.
   *  If one match is found, return that account. If multiple matches exist (e.g., a user registered two accounts with the same phone number, one with a leading '0' and one without), return the exact match.
   * 3. If the phone number cannot be normalized, attempt to find it with an exact match.
   *
   * @example
   * - DB: 61 0412 345 678
   * - input: 61 412 345 678
   * - return : user with 61 0412 345 678
   *
   * @example
   * - DB: 61 412 345 678
   * - input: 61 0412 345 678
   * - return : user with 61 412 345 678
   *
   * @example
   * - DB: 61 0412 345 678, 61 412 345 678
   * - input: 61 0412 345 678
   * - return : user with 61 0412 345 678
   */
  const findUserByNormalizedPhone = async (phone: string): Promise<Nullable<User>> => {
    const phoneNumberParser = new PhoneNumberParser(phone);

    const { internationalNumber, internationalNumberWithLeadingZero, isValid } = phoneNumberParser;

    // If the phone number is not a valid international phone number, return the user with the exact match.
    if (!isValid || !internationalNumber || !internationalNumberWithLeadingZero) {
      return findUserByPhone(phone);
    }

    const users = await pool.any<User>(sql`
      select ${sql.join(Object.values(fields), sql`,`)}
      from ${table}
      where ${fields.primaryPhone}=${internationalNumber}
      or ${fields.primaryPhone}=${internationalNumberWithLeadingZero}
      order by ${fields.createdAt} desc
    `);

    if (users.length === 0) {
      return null;
    }

    // If only one user is found, return that user.
    if (users.length === 1) {
      return users[0] ?? null;
    }

    // Incase user has created two different accounts with the same phone number, one with leading '0' and one without.
    // If more than one user is found, return the user with the exact match.
    // Otherwise, return the first found user, which should be the be the latest one.
    return users.find((user) => user.primaryPhone === phone) ?? users[0] ?? null;
  };

  const findUserById = async (id: string): Promise<User> =>
    pool.one<User>(sql`
      select ${sql.join(Object.values(fields), sql`,`)}
      from ${table}
      where ${fields.id}=${id}
    `);

  const findUserByIdentity = async (target: string, userId: string) =>
    pool.maybeOne<User>(
      sql`
        select ${sql.join(Object.values(fields), sql`,`)}
        from ${table}
        where ${fields.identities}::json#>>array[${target}, 'userId'] = ${userId}
      `
    );

  const hasUser = async (username: string, caseSensitive: boolean, excludeUserId?: string) =>
    pool.exists(sql`
      select ${fields.id}
      from ${table}
      ${
        caseSensitive
          ? sql`where ${fields.username}=${username}`
          : sql`where ${fields.usernameLower}=lower(${username})`
      }
      ${conditionalSql(excludeUserId, (id) => sql`and ${fields.id}<>${id}`)}
    `);

  /**
   * Groups of usernames that collide once compared case-insensitively (i.e. would clash under a
   * case-insensitive policy). Each row is one `lower(username)` value shared by more than one user,
   * with the colliding user ids. Ordered oldest-group-first and capped by `limit` for sampling.
   */
  const findUsernameCaseConflicts = async (limit: number) =>
    pool.any<{ usernameLower: string; userIds: string[] }>(sql`
      select ${fields.usernameLower} as "usernameLower",
             array_agg(${fields.id}) as "userIds"
      from ${table}
      where ${fields.usernameLower} is not null
      group by ${fields.usernameLower}
      having count(*) > 1
      order by min(${fields.createdAt})
      limit ${limit}
    `);

  /** Total number of case-insensitive username collision groups (see {@link findUsernameCaseConflicts}). */
  const countUsernameCaseConflicts = async () =>
    pool.oneFirst<number>(sql`
      select count(*)::int from (
        select 1
        from ${table}
        where ${fields.usernameLower} is not null
        group by ${fields.usernameLower}
        having count(*) > 1
      ) as conflicts
    `);

  const hasUserWithId = async (id: string) =>
    pool.exists(sql`
      select ${fields.id}
      from ${table}
      where ${fields.id}=${id}
    `);

  const hasUserWithEmail = async (email: string, excludeUserId?: string) =>
    pool.exists(sql`
      select ${fields.primaryEmail}
      from ${table}
      where ${fields.primaryEmailLower}=lower(${email})
      ${conditionalSql(excludeUserId, (id) => sql`and ${fields.id}<>${id}`)}
    `);

  /**
   * Checks if a user exists in the database with an exact match on their phone number.
   */
  const hasUserWithPhone = async (phone: string, excludeUserId?: string) =>
    pool.exists(sql`
      select ${fields.primaryPhone}
      from ${table}
      where ${fields.primaryPhone}=${phone}
      ${conditionalSql(excludeUserId, (id) => sql`and ${fields.id}<>${id}`)}
    `);

  /**
   * Checks if a user exists in the database with a phone number that matches the provided
   * number in either normalized format or with a leading '0'.
   *
   * @remarks
   * This function normalizes the input phone number to account for variations in formatting.
   * It checks for the existence of a user with the same phone number in two formats:
   * - Standard international format (e.g., 61412345678)
   * - International format with a leading '0' before the local number (e.g., 610412345678)
   *
   * If the provided phone number is not a valid international format, it falls back to checking
   * for an exact match using the `hasUserWithPhone` function.
   *
   * @param phone - The phone number to check for user existence.
   * @param excludeUserId - (Optional) If provided, excludes the user with this ID from the search,
   * allowing for updates without false positives.
   *
   * @example
   * // Database contains: 610412345678
   * hasUserWithNormalizedPhone(61412345678); // returns: true
   *
   *  @example
   * // Database contains: 61412345678
   * hasUserWithNormalizedPhone(610412345678); // returns: true
   */
  const hasUserWithNormalizedPhone = async (phone: string, excludeUserId?: string) => {
    const phoneNumberParser = new PhoneNumberParser(phone);

    const { internationalNumber, internationalNumberWithLeadingZero, isValid } = phoneNumberParser;

    // If the phone number is not a valid international phone number, find user with exact match.
    if (!isValid || !internationalNumber || !internationalNumberWithLeadingZero) {
      return hasUserWithPhone(phone, excludeUserId);
    }

    // Check if the user exists with any of the two formats.
    return pool.exists(sql`
      select ${fields.primaryPhone}
      from ${table}
      where (${fields.primaryPhone}=${internationalNumber}
      or ${fields.primaryPhone}=${internationalNumberWithLeadingZero})
      ${conditionalSql(excludeUserId, (id) => sql`and ${fields.id}<>${id}`)}
    `);
  };

  const hasUserWithIdentity = async (target: string, userId: string, excludeUserId?: string) =>
    pool.exists(
      sql`
        select ${fields.id}
        from ${table}
        where ${fields.identities}::json#>>array[${target}, 'userId'] = ${userId}
        ${conditionalSql(excludeUserId, (id) => sql`and ${fields.id}<>${id}`)}
      `
    );

  /**
   * Build the `where` clause for finding users with the given conditions joined with `and`.
   *
   * @see {@link UserConditions} for more information about the conditions.
   */
  const buildUserConditions = ({ search, identity, relation, customData }: UserConditions) => {
    const hasSearch = search?.matches.length;
    const id = sql.identifier;
    const buildIdentityCondition = () => {
      if (!identity) {
        return;
      }

      if (identity.type === 'social') {
        return sql`${fields.identities}::json#>>array[${identity.provider}, 'userId'] = ${identity.identityId}`;
      }

      return sql`exists (
        select 1
        from ${id([UserSsoIdentities.table])}
        where ${id([UserSsoIdentities.table, UserSsoIdentities.fields.issuer])} = ${
          identity.provider
        }
        and ${id([UserSsoIdentities.table, UserSsoIdentities.fields.identityId])} = ${
          identity.identityId
        }
        and ${id([UserSsoIdentities.table, UserSsoIdentities.fields.userId])} = ${id([
          Users.table,
          Users.fields.id,
        ])}
      )`;
    };

    const buildRelationCondition = () => {
      if (!relation) {
        return;
      }

      const { table, field, type, value } = relation;

      return sql`
        ${type === 'exists' ? sql`exists` : sql`not exists`} (
          select 1
          from ${id([table])}
          where ${id([table, field])} = ${value}
          and ${id([table, 'user_id'])} = ${id([Users.table, Users.fields.id])}
        )
      `;
    };

    const buildCustomDataCondition = () => {
      if (!customData || customData.length === 0) {
        return;
      }

      return sql`(${sql.join(
        customData.map((value) => sql`${fields.customData} @> ${value}::jsonb`),
        sql` or `
      )})`;
    };

    const conditions = conditionalArray(
      buildIdentityCondition(),
      buildRelationCondition(),
      hasSearch && sql`(${buildConditionsFromSearch(search, userSearchFields)})`,
      buildCustomDataCondition()
    );

    if (conditions.length === 0) {
      return sql``;
    }

    return sql`where ${sql.join(conditions, sql` and `)}`;
  };

  const countUsers = async (conditions: UserConditions) =>
    pool.one<{ count: number }>(sql`
      select count(*)
      from ${table}
      ${buildUserConditions(conditions)}
    `);

  const findUsers = async (limit: number, offset: number, conditions: UserConditions) =>
    pool.any<User>(
      sql`
        select ${sql.join(
          Object.values(fields).map((field) => sql`${table}.${field}`),
          sql`,`
        )}
        from ${table}
        ${buildUserConditions(conditions)}
        order by ${fields.createdAt} desc, ${fields.id}
        limit ${limit}
        offset ${offset}
      `
    );

  const findUsersByIds = async (userIds: string[]): Promise<readonly User[]> =>
    userIds.length > 0
      ? pool.any<User>(sql`
        select ${sql.join(Object.values(fields), sql`, `)}
        from ${table}
        where ${fields.id} in (${sql.join(userIds, sql`, `)})
      `)
      : [];

  const findUserByWebAuthnCredential = async (credentialId: string, rpId?: string) =>
    pool.maybeOne<User>(sql`
      select ${sql.join(
        Object.values(fields).map((field) => sql`${table}.${field}`),
        sql`,`
      )}
      from ${table}
      where ${fields.mfaVerifications}::jsonb @> ${sql.jsonb([
        {
          type: MfaFactor.WebAuthn,
          credentialId,
          ...cond(rpId && { rpId }),
        },
      ])}
      limit 1
    `);

  const updateUser = buildUpdateWhereWithPool(pool)(Users, true);

  const updateUserById = async (
    id: string,
    set: Partial<OmitAutoSetFields<CreateUser>>,
    jsonbMode: 'replace' | 'merge' = 'merge'
  ) =>
    updateUser({
      set: normalizeUpdateUserSet(set),
      where: { id },
      jsonbMode,
    });

  /**
   * Update a user only while the user still has no local password. Returns `null` when the
   * condition does not match, including when a concurrent reset set one while the Action ran.
   */
  const updateUserByIdIfNoPassword = async (
    id: string,
    set: Partial<OmitAutoSetFields<CreateUser>>,
    jsonbMode: 'replace' | 'merge' = 'merge'
  ): Promise<Nullable<User>> => {
    try {
      return await updateUser({
        set: normalizeUpdateUserSet(set),
        where: { id, passwordEncrypted: null },
        jsonbMode,
      });
    } catch (error: unknown) {
      if (error instanceof UpdateError) {
        return null;
      }

      throw error;
    }
  };

  const updateUserTotpMfaVerificationLastUsed = async (
    id: string,
    mfaVerificationId: string,
    usedTimeStep: number,
    lastUsedAt = new Date().toISOString()
  ) =>
    pool.maybeOne<User>(sql`
      update ${table}
      set ${fields.mfaVerifications} = (
        select jsonb_agg(
          case
            when item->>'id' = ${mfaVerificationId} and item->>'type' = ${MfaFactor.TOTP}
              then item || jsonb_build_object(
                'lastUsedAt', ${lastUsedAt}::text,
                'lastUsedTimeStep', ${usedTimeStep}::integer
              )
            else item
          end
          order by ordinal
        )
        from jsonb_array_elements(${fields.mfaVerifications}::jsonb) with ordinality as mfa(item, ordinal)
      )
      where ${fields.id} = ${id}
        and exists (
          select 1
          from jsonb_array_elements(${fields.mfaVerifications}::jsonb) as mfa(item)
          where item->>'id' = ${mfaVerificationId}
            and item->>'type' = ${MfaFactor.TOTP}
            and (
              not (item ? 'lastUsedTimeStep')
              or case
                when jsonb_typeof(item->'lastUsedTimeStep') = 'number'
                  then (item->>'lastUsedTimeStep')::integer < ${usedTimeStep}::integer
                else false
              end
            )
        )
      returning *
    `);

  const insertUserQuery = buildInsertIntoWithPool(pool)(Users, {
    returning: true,
  });

  const insertUser = async (data: OmitAutoSetFields<CreateUser>) => {
    if (data.primaryPhone) {
      validatePhoneNumber(data.primaryPhone);
    }

    return insertUserQuery({
      ...data,
      ...cond(
        data.primaryPhone && {
          primaryPhone: new PhoneNumberParser(data.primaryPhone).internationalNumber,
        }
      ),
    });
  };

  const deleteUserById = async (id: string) => {
    const { rowCount } = await pool.query(sql`
      delete from ${table}
      where ${fields.id}=${id}
    `);

    if (rowCount < 1) {
      throw new DeletionError(Users.table, id);
    }
  };

  const deleteUserIdentity = async (userId: string, target: string) =>
    pool.one<User>(sql`
      update ${table}
      set ${fields.identities}=${fields.identities}::jsonb-${target}
      where ${fields.id}=${userId}
      returning *
    `);

  const hasActiveUsers = async () =>
    pool.exists(sql`
      select ${fields.id}
      from ${table}
      where ${fields.isSuspended} = false
      limit 1
    `);

  const getDailyNewUserCountsByTimeInterval = async (
    startTimeExclusive: number,
    endTimeInclusive: number
  ) =>
    pool.any<{ date: string; count: number }>(sql`
      select date(${fields.createdAt}), count(*)
      from ${table}
      where ${fields.createdAt} > to_timestamp(${startTimeExclusive}::double precision / 1000)
      and ${fields.createdAt} <= to_timestamp(${endTimeInclusive}::double precision / 1000)
      group by date(${fields.createdAt})
    `);

  return {
    findUserByUsername,
    findUserByEmail,
    findUserByPhone,
    findUserByNormalizedPhone,
    findUserById,
    findUserByWebAuthnCredential,
    findUserByIdentity,
    hasUser,
    findUsernameCaseConflicts,
    countUsernameCaseConflicts,
    hasUserWithId,
    hasUserWithEmail,
    hasUserWithPhone,
    hasUserWithNormalizedPhone,
    hasUserWithIdentity,
    countUsers,
    findUsers,
    findUsersByIds,
    updateUserById,
    updateUserByIdIfNoPassword,
    updateUserTotpMfaVerificationLastUsed,
    insertUser,
    deleteUserById,
    deleteUserIdentity,
    hasActiveUsers,
    getDailyNewUserCountsByTimeInterval,
  };
};
/* eslint-enable max-lines */
