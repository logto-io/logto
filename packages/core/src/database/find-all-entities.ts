import { type GeneratedSchema, type SchemaLike } from '@logto/schemas';
import { sql, type CommonQueryMethods } from '@silverhand/slonik';

import { conditionalSql, convertToIdentifiers, manyRows } from '#src/utils/sql.js';

import { buildSearchSql, expandFields, type SearchOptions } from './utils.js';

/**
 * Build a function that finds all entities of a schema, sorted by the given fields and then by `id`,
 * since Postgres can return tied rows in a different order for each page.
 */
export const buildFindAllEntitiesWithPool =
  (pool: CommonQueryMethods) =>
  <
    Keys extends string,
    CreateSchema extends Partial<SchemaLike<Keys | 'id'>>,
    Schema extends SchemaLike<Keys | 'id'>,
  >(
    schema: GeneratedSchema<Keys | 'id', CreateSchema, Schema>,
    orderBy: Array<{
      field: Keys | 'id';
      order: 'asc' | 'desc';
    }> = []
  ) => {
    const { table, fields } = convertToIdentifiers(schema);
    const orderBySql = orderBy.map(({ field, order }) =>
      // Note: 'desc' and 'asc' are keywords, so we don't pass them as values
      order === 'desc' ? sql`${fields[field]} desc` : sql`${fields[field]} asc`
    );

    return async <SearchKeys extends Keys | 'id'>(
      limit?: number,
      offset?: number,
      search?: SearchOptions<SearchKeys>
    ) =>
      manyRows(
        pool.query<Schema>(sql`
          select ${expandFields(schema)}
          from ${table}
          ${buildSearchSql(schema, search)}
          order by ${sql.join([...orderBySql, fields.id], sql`, `)}
          ${conditionalSql(limit, (limit) => sql`limit ${limit}`)}
          ${conditionalSql(offset, (offset) => sql`offset ${offset}`)}
        `)
      );
  };
