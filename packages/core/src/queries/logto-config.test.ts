import {
  type LogtoConfigKey,
  LogtoConfigs,
  LogtoActionKey,
  LogtoOidcConfigKey,
  LogtoTenantConfigKey,
  OidcSigningKeyStatus,
} from '@logto/schemas';
import { createMockPool, createMockQueryResult, sql } from '@silverhand/slonik';

import { DeletionError } from '#src/errors/SlonikError/index.js';
import { createMockCommonQueryMethods, expectSqlString } from '#src/test-utils/query.js';
import { MockWellKnownCache } from '#src/test-utils/tenant.js';
import { convertToIdentifiers } from '#src/utils/sql.js';
import { expectSqlAssert, type QueryType } from '#src/utils/test-utils.js';

const { jest } = import.meta;

const mockQuery: jest.MockedFunction<QueryType> = jest.fn();

const pool = createMockPool({
  query: async (sql, values) => {
    return mockQuery(sql, values);
  },
});

const { createLogtoConfigQueries } = await import('./logto-config.js');

const {
  getAdminConsoleConfig,
  getCloudConnectionData,
  getRowsByKeys,
  getSigningKeyRotationState,
  setSigningKeyRotationAt,
  setTenantCacheExpiresAt,
  upsertAction,
  upsertSigningKeyRotationState,
  updateAdminConsoleConfig,
  updateOidcConfigsByKey,
  deleteAction,
} = createLogtoConfigQueries(pool, new MockWellKnownCache());

describe('connector queries', () => {
  const { table, fields } = convertToIdentifiers(LogtoConfigs);
  const qualifiedValueField = sql.identifier([LogtoConfigs.table, LogtoConfigs.fields.value]);

  test('getAdminConsoleConfig', async () => {
    const rowData = { key: 'adminConsole', value: `{"signInExperienceCustomized": false}` };
    const expectSql = sql`
      select ${fields.value} from ${table}
      where ${fields.key} = ${LogtoTenantConfigKey.AdminConsole}
    `;

    mockQuery.mockImplementationOnce(async (sql, values) => {
      expectSqlAssert(sql, expectSql.sql);
      expect(values).toEqual([LogtoTenantConfigKey.AdminConsole]);

      return createMockQueryResult([rowData]);
    });

    const result = await getAdminConsoleConfig();
    expect(result).toEqual(rowData);
  });

  test('updateAdminConsoleConfig', async () => {
    const targetValue = { signInExperienceCustomized: true };
    const targetRowData = { key: 'adminConsole', value: JSON.stringify(targetValue) };
    const expectSql = sql`
      update ${table}
      set ${fields.value} = coalesce(${fields.value},'{}'::jsonb) || ${sql.jsonb(targetValue)}
      where ${fields.key} = ${LogtoTenantConfigKey.AdminConsole}
      returning ${fields.value}
    `;

    mockQuery.mockImplementationOnce(async (sql, values) => {
      expectSqlAssert(sql, expectSql.sql);
      expect(values).toMatchObject([
        JSON.stringify(targetValue),
        LogtoTenantConfigKey.AdminConsole,
      ]);

      return createMockQueryResult([targetRowData]);
    });

    const result = await updateAdminConsoleConfig(targetValue);
    expect(result).toEqual(targetRowData);
  });

  test('getCloudConnectionData', async () => {
    const rowData = {
      key: 'cloudConnection',
      value: `"appId": "abc", "resource": "https://foo.io/api"`,
    };
    const expectSql = sql`
      select ${fields.value} from ${table}
      where ${fields.key} = ${LogtoTenantConfigKey.CloudConnection}
    `;

    mockQuery.mockImplementationOnce(async (sql, values) => {
      expectSqlAssert(sql, expectSql.sql);
      expect(values).toEqual([LogtoTenantConfigKey.CloudConnection]);

      return createMockQueryResult([rowData]);
    });

    const result = await getCloudConnectionData();
    expect(result).toEqual(rowData);
  });

  test('getRowsByKeys', async () => {
    const rowData = [
      { key: 'adminConsole', value: `{"signInExperienceCustomized": false}` },
      { key: 'oidc.privateKeys', value: `[{ "id": "foo", value: "bar", "createdAt": 123456789 }]` },
    ];
    const keys = rowData.map((row) => row.key) as LogtoConfigKey[];
    const expectSql = sql`
      select ${sql.join([fields.key, fields.value], sql`,`)} from ${table}
        where ${fields.key} in (${sql.join(keys, sql`,`)})
    `;

    mockQuery.mockImplementationOnce(async (sql, values) => {
      expectSqlAssert(sql, expectSql.sql);
      expect(values).toEqual(keys);

      return createMockQueryResult(rowData);
    });

    const result = await getRowsByKeys(keys);
    expect(result.rows).toEqual(rowData);
  });

  test('updateOidcConfigsByKey', async () => {
    const targetValue = { ttl: 123_456_789 };
    const targetRowData = [{ key: LogtoOidcConfigKey.Session, value: JSON.stringify(targetValue) }];

    const expectSql = sql`
      insert into ${table} (${fields.key}, ${fields.value})
        values (${LogtoOidcConfigKey.Session}, ${sql.jsonb(targetValue)})
        on conflict (${fields.tenantId}, ${fields.key}) do update set ${fields.value} = ${sql.jsonb(
          targetValue
        )}
        returning *
    `;

    mockQuery.mockImplementationOnce(async (sql, values) => {
      expectSqlAssert(sql, expectSql.sql);
      expect(values).toMatchObject([
        LogtoOidcConfigKey.Session,
        JSON.stringify(targetValue),
        JSON.stringify(targetValue),
      ]);

      return createMockQueryResult(targetRowData);
    });

    void updateOidcConfigsByKey(LogtoOidcConfigKey.Session, targetValue);
  });

  test('upsertAction', async () => {
    const targetValue = {
      script: 'export default async () => ({ action: "updateUser" });',
      environmentVariables: {
        API_KEY: '<api-key>',
      },
      enabled: true,
      onExecutionError: 'allow' as const,
    };
    const targetRowData = [{ key: LogtoActionKey.PostSignIn, value: targetValue }];
    const expectSql = sql`
      insert into ${table} (${fields.key}, ${fields.value})
        values (${LogtoActionKey.PostSignIn}, ${sql.jsonb(targetValue)})
        on conflict (${fields.tenantId}, ${fields.key}) do update set ${fields.value} = ${sql.jsonb(
          targetValue
        )}
        returning *
    `;

    mockQuery.mockImplementationOnce(async (sql, values) => {
      expectSqlAssert(sql, expectSql.sql);
      expect(values).toMatchObject([
        LogtoActionKey.PostSignIn,
        JSON.stringify(targetValue),
        JSON.stringify(targetValue),
      ]);

      return createMockQueryResult(targetRowData as never);
    });

    await expect(upsertAction(LogtoActionKey.PostSignIn, targetValue)).resolves.toEqual(
      targetRowData[0]
    );
  });

  test('deleteAction', async () => {
    const expectSql = sql`
      delete from ${table}
      where ${fields.key}=${LogtoActionKey.PostFirstFactorVerification}
    `;

    mockQuery.mockImplementationOnce(async (sql, values) => {
      expectSqlAssert(sql, expectSql.sql);
      expect(values).toEqual([LogtoActionKey.PostFirstFactorVerification]);

      return { ...createMockQueryResult([]), rowCount: 1 };
    });

    await expect(deleteAction(LogtoActionKey.PostFirstFactorVerification)).resolves.toBeUndefined();
  });

  test('deleteAction throws DeletionError when row is not found', async () => {
    const expectSql = sql`
      delete from ${table}
      where ${fields.key}=${LogtoActionKey.PostFirstFactorVerification}
    `;

    mockQuery.mockImplementationOnce(async (sql, values) => {
      expectSqlAssert(sql, expectSql.sql);
      expect(values).toEqual([LogtoActionKey.PostFirstFactorVerification]);

      return { ...createMockQueryResult([]), rowCount: 0 };
    });

    await expect(deleteAction(LogtoActionKey.PostFirstFactorVerification)).rejects.toMatchError(
      new DeletionError(LogtoConfigs.table, LogtoActionKey.PostFirstFactorVerification)
    );
  });

  test('getSigningKeyRotationState', async () => {
    const rowData = [
      {
        key: LogtoTenantConfigKey.SigningKeyRotationState,
        value: { signingKeyRotationAt: 123_456_789 },
      },
    ];
    const expectSql = sql`
      select ${sql.join([fields.key, fields.value], sql`,`)} from ${table}
        where ${fields.key} = ${LogtoTenantConfigKey.SigningKeyRotationState}
    `;

    mockQuery.mockImplementationOnce(async (sql, values) => {
      expectSqlAssert(sql, expectSql.sql);
      expect(values).toEqual([LogtoTenantConfigKey.SigningKeyRotationState]);

      return createMockQueryResult(rowData as never);
    });

    const result = await getSigningKeyRotationState();
    expect(result).toEqual({ signingKeyRotationAt: 123_456_789 });
  });

  test('upsertSigningKeyRotationState', async () => {
    const targetValue = { tenantCacheExpiresAt: 123_456_789 };
    const targetRowData = { value: targetValue };
    const expectSql = sql`
      insert into ${table} (${fields.key}, ${fields.value})
        values (${LogtoTenantConfigKey.SigningKeyRotationState}, ${sql.jsonb(targetValue)})
        on conflict (${fields.tenantId}, ${fields.key}) do update
        set ${fields.value} = ${sql.jsonb(targetValue)}
        returning ${fields.value}
    `;

    mockQuery.mockImplementationOnce(async (sql, values) => {
      expectSqlAssert(sql, expectSql.sql);
      expect(values).toMatchObject([
        LogtoTenantConfigKey.SigningKeyRotationState,
        JSON.stringify(targetValue),
        JSON.stringify(targetValue),
      ]);

      return createMockQueryResult([targetRowData] as never);
    });

    const result = await upsertSigningKeyRotationState(targetValue);
    expect(result).toEqual(targetValue);
  });

  test('setTenantCacheExpiresAt', async () => {
    const timestamp = 123_456_789;
    const targetValue = { tenantCacheExpiresAt: timestamp, signingKeyRotationAt: 987_654_321 };
    const expectSql = sql`
      insert into ${table} (${fields.key}, ${fields.value})
        values (
          ${LogtoTenantConfigKey.SigningKeyRotationState},
          ${sql.jsonb({ tenantCacheExpiresAt: timestamp })}
        )
        on conflict (${fields.tenantId}, ${fields.key}) do update
        set ${fields.value} = coalesce(${qualifiedValueField}, '{}'::jsonb) || ${sql.jsonb({
          tenantCacheExpiresAt: timestamp,
        })}
        returning ${fields.value}
    `;

    mockQuery.mockImplementationOnce(async (sql, values) => {
      expectSqlAssert(sql, expectSql.sql);
      expect(values).toMatchObject([
        LogtoTenantConfigKey.SigningKeyRotationState,
        JSON.stringify({ tenantCacheExpiresAt: timestamp }),
        JSON.stringify({ tenantCacheExpiresAt: timestamp }),
      ]);

      return createMockQueryResult([{ value: targetValue }] as never);
    });

    await expect(setTenantCacheExpiresAt(timestamp)).resolves.toEqual(targetValue);
  });

  test('setSigningKeyRotationAt', async () => {
    const timestamp = 123_456_789;
    const targetValue = { tenantCacheExpiresAt: 987_654_321, signingKeyRotationAt: timestamp };
    const expectSql = sql`
      insert into ${table} (${fields.key}, ${fields.value})
        values (
          ${LogtoTenantConfigKey.SigningKeyRotationState},
          ${sql.jsonb({ signingKeyRotationAt: timestamp })}
        )
        on conflict (${fields.tenantId}, ${fields.key}) do update
        set ${fields.value} = coalesce(${qualifiedValueField}, '{}'::jsonb) || ${sql.jsonb({
          signingKeyRotationAt: timestamp,
        })}
        returning ${fields.value}
    `;

    mockQuery.mockImplementationOnce(async (sql, values) => {
      expectSqlAssert(sql, expectSql.sql);
      expect(values).toMatchObject([
        LogtoTenantConfigKey.SigningKeyRotationState,
        JSON.stringify({ signingKeyRotationAt: timestamp }),
        JSON.stringify({ signingKeyRotationAt: timestamp }),
      ]);

      return createMockQueryResult([{ value: targetValue }] as never);
    });

    await expect(setSigningKeyRotationAt(timestamp)).resolves.toEqual(targetValue);
  });
});

it('invalidates cached OIDC conformance defaults after the first update', async () => {
  const methods = createMockCommonQueryMethods();
  const { getOidcConformanceConfig, upsertOidcConformanceConfig } = createLogtoConfigQueries(
    methods as never,
    new MockWellKnownCache()
  );
  const value = { updatedAtInSeconds: true };
  methods.query.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [{ value }] });
  methods.one.mockResolvedValueOnce({ value });

  await expect(getOidcConformanceConfig()).resolves.toEqual({ updatedAtInSeconds: false });
  await expect(getOidcConformanceConfig()).resolves.toEqual({ updatedAtInSeconds: false });
  expect(methods.query).toHaveBeenCalledTimes(1);

  await expect(upsertOidcConformanceConfig(value)).resolves.toEqual(value);
  await expect(getOidcConformanceConfig()).resolves.toEqual(value);
});

describe('logto config transactional queries', () => {
  const methods = createMockCommonQueryMethods();
  const transactionalQueries = createLogtoConfigQueries(methods as never, new MockWellKnownCache());

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('lockPrivateSigningKeys', async () => {
    await transactionalQueries.lockPrivateSigningKeys();

    expect(methods.query).toHaveBeenCalledTimes(1);
    expect(methods.query).toHaveBeenCalledWith(expectSqlString('for update'));
  });

  test('lockPrivateSigningKeysAndRotationState', async () => {
    await transactionalQueries.lockPrivateSigningKeysAndRotationState();

    expect(methods.query).toHaveBeenCalledTimes(1);
    expect(methods.query).toHaveBeenCalledWith(expectSqlString('for update'));
  });

  test('getPrivateSigningKeys', async () => {
    const currentPrivateKeys = [
      {
        id: 'current',
        value: 'current-value',
        createdAt: 123_456_789,
        status: OidcSigningKeyStatus.Current,
      },
    ];

    methods.query.mockResolvedValueOnce({
      rows: [{ key: LogtoOidcConfigKey.PrivateKeys, value: currentPrivateKeys }],
    } as never);

    const result = await transactionalQueries.getPrivateSigningKeys();

    expect(methods.query).toHaveBeenCalledTimes(1);
    expect(result).toEqual(currentPrivateKeys);
  });

  test('upsertPrivateSigningKeys', async () => {
    const updatedPrivateKeys = [
      {
        id: 'next-current',
        value: 'next-value',
        createdAt: 222_222_222,
        status: OidcSigningKeyStatus.Current,
      },
      {
        id: 'current',
        value: 'current-value',
        createdAt: 123_456_789,
        status: OidcSigningKeyStatus.Previous,
      },
    ];

    methods.one.mockResolvedValueOnce({
      key: LogtoOidcConfigKey.PrivateKeys,
      value: updatedPrivateKeys,
    });

    await transactionalQueries.upsertPrivateSigningKeys(updatedPrivateKeys);

    expect(methods.one).toHaveBeenCalledTimes(1);
  });
});
