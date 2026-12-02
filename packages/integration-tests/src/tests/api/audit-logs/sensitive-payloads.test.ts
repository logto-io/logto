import { LogResult, defaultTenantId, type Log } from '@logto/schemas';
import { generateStandardId } from '@logto/shared';
import { assertEnv } from '@silverhand/essentials';
import { createInterceptorsPreset, createPool, sql, type DatabasePool } from '@silverhand/slonik';

import { getAuditLogs, getLog } from '#src/api/logs.js';
import { initExperienceClient } from '#src/helpers/client.js';
import { expectRejects } from '#src/helpers/index.js';
import { runAsTenant } from '#src/helpers/tenant-role.js';

const backupCodeKey = 'Interaction.SignIn.Verification.BackupCode.Submit';
const samlCallbackKey = 'SamlApplication.Callback';
const idpInitiatedSsoKey = 'Interaction.SignIn.Verification.IdpInitiatedSso.Create';
const entityEndpoint = 'https://example.com/acs';

describe('audit log payload masking', () => {
  // eslint-disable-next-line @silverhand/fp/no-let -- Jest lifecycle initializes the pool
  let pool: DatabasePool;

  beforeAll(async () => {
    // eslint-disable-next-line @silverhand/fp/no-mutation -- Jest lifecycle initializes the pool
    pool = await createPool(assertEnv('DB_URL'), { interceptors: createInterceptorsPreset() });
  });

  afterAll(async () => {
    await pool.end();
  });

  it('stores a masked backup code and returns it masked in both log APIs', async () => {
    const userAgent = `backup-code-mask-test-${generateStandardId()}`;
    const client = await initExperienceClient({ extraHeaders: { 'user-agent': userAgent } });
    const errorCode = 'session.identifier_not_found';

    await expectRejects(client.verifyBackupCode({ code: 'a1b2c3d4e5' }), {
      code: errorCode,
      status: 404,
    });

    const { id, payload, createdAt } = await pool.one<
      Pick<Log, 'id' | 'payload' | 'createdAt'>
    >(sql`
      select id, payload, created_at from logs
      where tenant_id = ${defaultTenantId} and key = ${backupCodeKey}
        and payload ->> 'userAgent' = ${userAgent}
    `);
    const expectedPayload = {
      key: backupCodeKey,
      result: LogResult.Error,
      error: { code: errorCode },
      payload: { code: '******' },
    };

    expect(payload).toMatchObject(expectedPayload);
    const logs = await getAuditLogs(
      new URLSearchParams({
        logKey: backupCodeKey,
        start_time: String(createdAt),
        end_time: String(createdAt),
      })
    );

    expect(logs.find((log) => log.id === id)?.payload).toMatchObject(expectedPayload);
    await expect(getLog(id)).resolves.toMatchObject({ id, payload: expectedPayload });
  });

  const historicalPayloads = [
    {
      key: backupCodeKey,
      stored: { payload: { code: 'a1b2c3d4e5' } },
      expected: { payload: { code: '******' } },
    },
    {
      key: samlCallbackKey,
      stored: { context: 'encoded-assertion', entityEndpoint, query: { code: 'oidc-code' } },
      expected: { context: '******', entityEndpoint, query: { code: 'oidc-code' } },
    },
    {
      key: idpInitiatedSsoKey,
      stored: {
        connectorId: 'sso-connector-1',
        ssoSessionId: 'sso-session-id',
        assertionContent: { nameId: 'user@example.com' },
      },
      expected: {
        connectorId: 'sso-connector-1',
        ssoSessionId: '******',
        assertionContent: { nameId: 'user@example.com' },
      },
    },
  ];

  it.each(historicalPayloads)(
    'masks historical $key logs in both log APIs',
    async ({ key, stored, expected }) => {
      const id = generateStandardId();
      const applicationId = generateStandardId();
      const metadata = { key, result: LogResult.Success, applicationId };

      // Bypass application-level masking to reproduce a row persisted by an older version.
      await runAsTenant(pool, defaultTenantId, async (transaction) =>
        transaction.query(sql`
        insert into logs (tenant_id, id, key, payload)
        values (${defaultTenantId}, ${id}, ${key}, ${sql.jsonb({ ...metadata, ...stored })})
      `)
      );

      try {
        const expectedPayload = { ...metadata, ...expected };
        const logs = await getAuditLogs(new URLSearchParams({ applicationId }));

        expect(logs.map((log) => ({ id: log.id, payload: log.payload }))).toEqual([
          { id, payload: expectedPayload },
        ]);
        await expect(getLog(id)).resolves.toMatchObject({ id, payload: expectedPayload });
      } finally {
        await pool.query(sql`delete from logs where tenant_id = ${defaultTenantId} and id = ${id}`);
      }
    }
  );
});
