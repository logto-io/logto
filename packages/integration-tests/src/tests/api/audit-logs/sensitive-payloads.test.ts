import { LogResult, SignInIdentifier, defaultTenantId, type Log } from '@logto/schemas';
import { generateStandardId } from '@logto/shared';
import { assertEnv } from '@silverhand/essentials';
import { createInterceptorsPreset, createPool, sql, type DatabasePool } from '@silverhand/slonik';

import { getAuditLogs, getLog } from '#src/api/logs.js';
import { initExperienceClient } from '#src/helpers/client.js';
import { expectRejects } from '#src/helpers/index.js';
import { runAsTenant } from '#src/helpers/tenant-role.js';
import { generateEmail } from '#src/utils.js';

const verificationKey = 'Interaction.SignIn.Verification.EmailVerificationCode.Submit';
const samlCallbackKey = 'SamlApplication.Callback';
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

  it('stores a masked verification code and returns it masked in both log APIs', async () => {
    const verificationId = generateStandardId();
    const identifier = { type: SignInIdentifier.Email, value: generateEmail() } as const;
    const client = await initExperienceClient();
    const errorCode = 'session.verification_session_not_found';

    await expectRejects(
      client.verifyVerificationCode({ identifier, verificationId, code: '123456' }),
      {
        code: errorCode,
        status: 404,
      }
    );

    const { id, payload, createdAt } = await pool.one<
      Pick<Log, 'id' | 'payload' | 'createdAt'>
    >(sql`
      select id, payload, created_at from logs
      where tenant_id = ${defaultTenantId} and key = ${verificationKey}
        and payload -> 'payload' ->> 'verificationId' = ${verificationId}
    `);
    const expectedPayload = {
      key: verificationKey,
      result: LogResult.Error,
      error: { code: errorCode },
      payload: { identifier, verificationId, code: '******' },
    };

    expect(payload).toMatchObject(expectedPayload);
    const logs = await getAuditLogs(
      new URLSearchParams({
        logKey: verificationKey,
        start_time: String(createdAt),
        end_time: String(createdAt),
      })
    );

    expect(logs.find((log) => log.id === id)?.payload).toMatchObject(expectedPayload);
    await expect(getLog(id)).resolves.toMatchObject({ id, payload: expectedPayload });
  });

  const historicalPayloads = [
    {
      key: verificationKey,
      stored: {
        payload: { code: '123456', verificationId: 'verification-1' },
        interaction: {
          interactionEvent: 'SignIn',
          verificationRecords: [
            {
              connectorId: 'connector-1',
              connectorSession: { codeVerifier: 'pkce-verifier', state: 'oauth-state' },
            },
          ],
        },
      },
      expected: {
        payload: { code: '******', verificationId: 'verification-1' },
        interaction: {
          interactionEvent: 'SignIn',
          verificationRecords: [{ connectorId: 'connector-1', connectorSession: '******' }],
        },
      },
    },
    {
      key: samlCallbackKey,
      stored: { context: 'encoded-assertion', entityEndpoint, query: { code: 'oidc-code' } },
      expected: { context: '******', entityEndpoint, query: { code: '******' } },
    },
    {
      key: 'Interaction.SignIn.Verification.IdpInitiatedSso.Create',
      stored: {
        connectorId: 'sso-connector-1',
        ssoSessionId: 'sso-session-id',
        assertionContent: { nameId: 'user@example.com' },
      },
      expected: {
        connectorId: 'sso-connector-1',
        ssoSessionId: '******',
        assertionContent: '******',
      },
    },
    {
      key: 'Interaction.SignIn.Identifier.SingleSignOn.Create',
      stored: {
        connectorId: 'sso-connector-1',
        idpInitiatedSamlSsoSession: {
          id: 'sso-session-id',
          connectorId: 'sso-connector-1',
          assertionContent: { nameId: 'user@example.com' },
          expiresAt: 1_700_000_000_000,
        },
      },
      expected: {
        connectorId: 'sso-connector-1',
        idpInitiatedSamlSsoSession: {
          id: '******',
          connectorId: 'sso-connector-1',
          assertionContent: '******',
          expiresAt: 1_700_000_000_000,
        },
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
