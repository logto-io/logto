import { Organizations } from '@logto/schemas';
import { sql } from '@silverhand/slonik';

import { buildSearchSql } from './utils.js';

describe('buildSearchSql()', () => {
  it('returns empty SQL when search is undefined', () => {
    const result = buildSearchSql(Organizations);

    expect(result.sql).toBe('');
    expect(result.values).toEqual([]);
  });

  it('builds case-insensitive search SQL for plain keywords', () => {
    const result = buildSearchSql(Organizations, {
      fields: ['id', 'name'],
      keyword: 'acme',
    });

    expect(result.sql).toBe(
      'where ("organizations"."id" ilike $1 or "organizations"."name" ilike $2)'
    );
    expect(result.values).toEqual(['%acme%', '%acme%']);
  });

  it('escapes _ and \\ while preserving % in keyword', () => {
    const result = buildSearchSql(
      Organizations,
      {
        fields: ['id', 'name'],
        keyword: String.raw`100%_test\path`,
      },
      sql`and `
    );

    expect(result.sql).toBe(
      'and ("organizations"."id" ilike $1 or "organizations"."name" ilike $2)'
    );
    expect(result.values).toEqual([String.raw`%100%\_test\\path%`, String.raw`%100%\_test\\path%`]);
  });

  it('preserves % wildcards for already-wrapped keywords', () => {
    const result = buildSearchSql(Organizations, {
      fields: ['id', 'name'],
      keyword: '%acme%',
    });

    expect(result.sql).toBe(
      'where ("organizations"."id" ilike $1 or "organizations"."name" ilike $2)'
    );
    expect(result.values).toEqual(['%%acme%%', '%%acme%%']);
  });

  it.each([String.raw`my\_org`, String.raw`100\%`, String.raw`a\\b`])(
    'preserves the existing escapes in %s',
    (keyword) => {
      const result = buildSearchSql(Organizations, { fields: ['name'], keyword });

      expect(result.values).toEqual([`%${keyword}%`]);
    }
  );
});
