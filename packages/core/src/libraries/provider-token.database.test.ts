import { randomUUID } from 'node:crypto';

import { SecretType, type SocialTokenSetSecret } from '@logto/schemas';
import { createInterceptorsPreset, createPool, sql, type DatabasePool } from '@silverhand/slonik';
import Sinon from 'sinon';

import { EnvSet } from '#src/env-set/index.js';
import SecretQueries from '#src/queries/secret.js';
import { decryptTokens, encryptTokenResponse } from '#src/utils/secret-encryption.js';

import { createProviderTokenLibrary } from './provider-token.js';

const { jest } = import.meta;
const databaseUrl = process.env.CONCURRENCY_TEST_DB_URL;

// eslint-disable-next-line no-use-extend-native/no-use-extend-native -- Promise.withResolvers is standard in supported Node versions.
const barrier = () => Promise.withResolvers<void>();

// Use an isolated schema so this test never touches the connected tenant's own secrets.
const withStoredGrant = async (
  run: (fixture: {
    secrets: SecretQueries;
    account: SocialTokenSetSecret;
    backend: SocialTokenSetSecret;
    pool: DatabasePool;
    onLockAttempt: () => void;
  }) => Promise<void>
) => {
  if (!databaseUrl) {
    throw new Error('CONCURRENCY_TEST_DB_URL is required');
  }
  const schema = 'vault_' + randomUUID().replaceAll('-', '');
  const admin = await createPool(databaseUrl);
  const url = new URL(databaseUrl);
  url.searchParams.set('options', '-c search_path=' + schema);
  const onLockAttempt = jest.fn();
  const pool = await createPool(url.toString(), {
    interceptors: [
      ...createInterceptorsPreset(),
      {
        beforeQueryExecution: (_context, query) => {
          if (/for update/i.test(query.sql)) {
            onLockAttempt();
          }
          return null;
        },
      },
    ],
    maximumPoolSize: 2,
  });
  const secrets = new SecretQueries(pool);
  const stub = Sinon.stub(EnvSet, 'values').value({
    ...EnvSet.values,
    databasePoolSize: 4, // One in-flight social refresh per tenant library in this fixture.
    secretVaultKek: Buffer.alloc(32).toString('base64'),
  });
  try {
    await admin.query(sql`create schema ${sql.identifier([schema])}`);
    await pool.query(sql`create table secrets (
      id text primary key, tenant_id text, user_id text, type text, metadata jsonb, encrypted_dek bytea,
      auth_tag bytea, iv bytea, ciphertext bytea, created_at timestamptz default now(), updated_at timestamptz default now()
    )`);
    await pool.query(
      sql`create table secret_social_connector_relations(secret_id text, target text, identity_id text, connector_id text)`
    );
    const { metadata, tokenSecret } = encryptTokenResponse({
      access_token: 'old-access',
      refresh_token: 'one-time-refresh',
      expires_in: -1,
    });
    await secrets.insert({
      id: 'secret',
      userId: 'alice',
      type: SecretType.FederatedTokenSet,
      metadata,
      ...tokenSecret,
    });
    await pool.query(
      sql`insert into secret_social_connector_relations values ('secret','github','123','github-app')`
    );
    const account = await secrets.findSocialTokenSetSecretByUserIdAndTarget('alice', 'github');
    const backend = await secrets.findSocialTokenSetSecretByUserIdAndTarget('alice', 'github', {
      connectorId: 'github-app',
      identityId: '123',
    });
    if (!account || !backend) {
      throw new Error('Missing test grant');
    }

    await run({ secrets, pool, account, backend, onLockAttempt });
  } finally {
    stub.restore();
    await pool.end();
    await admin.query(sql`drop schema if exists ${sql.identifier([schema])} cascade`);
    await admin.end();
  }
};

(databaseUrl ? describe : describe.skip)('social token rotation', () => {
  it('shares a slow local refresh and returns 429 when another process exceeds the lock wait', async () =>
    withStoredGrant(async ({ secrets, pool, account, backend, onLockAttempt }) => {
      const started = barrier();
      const release = barrier();
      const refresh = jest.fn(async (refreshToken: string) => {
        started.resolve();
        await release.promise;
        expect(refreshToken).toBe('one-time-refresh');
        return {
          access_token: 'new-access',
          ...encryptTokenResponse({
            access_token: 'new-access',
            refresh_token: 'new-refresh',
            expires_in: 3600,
          }),
        };
      });
      const getTokenSetRefresher = jest.fn(async () => refresh);
      const sso = { refreshTokenSetSecret: jest.fn() };
      const local = createProviderTokenLibrary(secrets, { getTokenSetRefresher }, sso);
      const remote = createProviderTokenLibrary(
        new SecretQueries(pool),
        { getTokenSetRefresher: async () => refresh },
        sso
      );
      const winner = local.retrieveAccessToken(account);
      await started.promise;
      // Even a regression to blocking locks must eventually release the test connection.
      const fallback = setTimeout(() => {
        release.resolve();
      }, 4000);
      try {
        // A local caller shares the pending promise without taking another pool connection.
        const localReaders = Promise.allSettled([winner, local.retrieveAccessToken(backend)]);
        await Promise.all([
          // A burst for different rows in one process cannot take the last pool connection either.
          expect(
            local.retrieveAccessToken({ ...account, id: 'another-row' })
          ).rejects.toMatchObject({ status: 429 }),
          expect(remote.retrieveAccessToken(backend)).rejects.toMatchObject({
            code: 'request.rate_limited',
            status: 429,
          }),
          expect(pool.oneFirst(sql`select 1`)).resolves.toBe(1),
        ]);
        // One attempt from the winner and one from the competing process.
        expect(onLockAttempt).toHaveBeenCalledTimes(2);
        expect(getTokenSetRefresher).toHaveBeenCalledTimes(1);
        release.resolve();
        for (const result of await localReaders) {
          expect(result).toMatchObject({
            status: 'fulfilled',
            value: { access_token: 'new-access', identity_id: '123' },
          });
        }
      } finally {
        clearTimeout(fallback);
        release.resolve();
      }
      // A client retry re-reads the committed token without a second provider call.
      await expect(remote.retrieveAccessToken(backend)).resolves.toMatchObject({
        access_token: 'new-access',
      });
      expect(refresh).toHaveBeenCalledTimes(1);
      expect(decryptTokens(await secrets.findById('secret'))).toEqual({
        access_token: 'new-access',
        refresh_token: 'new-refresh',
      });
    }));

  it('returns the refreshed token when another transaction commits during the lock wait', async () =>
    withStoredGrant(async ({ secrets, pool, account, onLockAttempt }) => {
      const written = barrier();
      const locking = barrier();
      jest.mocked(onLockAttempt).mockImplementationOnce(locking.resolve);
      const refresh = jest.fn();
      const reader = createProviderTokenLibrary(
        secrets,
        { getTokenSetRefresher: async () => refresh },
        { refreshTokenSetSecret: jest.fn() }
      );
      const writer = pool.transaction(async (transaction) => {
        const { tokenSecret, metadata } = encryptTokenResponse({
          access_token: 'new-access',
          expires_in: 3600,
        });
        await new SecretQueries(transaction).updateById(account.id, { ...tokenSecret, metadata });
        written.resolve();
        await locking.promise;
        // Keep the update uncommitted briefly once the reader starts its SELECT FOR UPDATE.
        await transaction.query(sql`select pg_sleep(0.025)`);
      });
      try {
        await Promise.all([
          writer,
          expect(
            written.promise.then(async () => reader.retrieveAccessToken(account))
          ).resolves.toMatchObject({
            access_token: 'new-access',
            identity_id: account.identityId,
          }),
        ]);
      } finally {
        locking.resolve();
      }
      expect(refresh).not.toHaveBeenCalled();
    }));

  it.each([
    ['alice', 'github-app', 'old-identity'],
    ['alice', 'other-app', '123'],
    ['bob', 'github-app', '123'],
  ])(
    'excludes a mismatched vault record for %s / %s / %s',
    async (userId, connectorId, identityId) =>
      withStoredGrant(async ({ secrets, backend }) => {
        await expect(
          secrets.findSocialTokenSetSecretByUserIdAndTarget(userId, backend.target, {
            connectorId,
            identityId,
          })
        ).resolves.toBeNull();
      })
  );

  it('shares a failure and starts a fresh attempt after settlement', async () =>
    withStoredGrant(async ({ secrets, account, backend }) => {
      const upstreamError = new Error('provider temporarily unavailable');
      const refresh = jest
        .fn(async () => ({
          access_token: 'recovered',
          ...encryptTokenResponse({
            access_token: 'recovered',
            refresh_token: 'rotated',
            expires_in: 3600,
          }),
        }))
        .mockRejectedValueOnce(upstreamError);
      const local = createProviderTokenLibrary(
        secrets,
        { getTokenSetRefresher: async () => refresh },
        { refreshTokenSetSecret: jest.fn() }
      );

      await Promise.all([
        expect(local.retrieveAccessToken(account)).rejects.toBe(upstreamError),
        expect(local.retrieveAccessToken(backend)).rejects.toBe(upstreamError),
      ]);
      expect(refresh).toHaveBeenCalledTimes(1);
      expect(decryptTokens(await secrets.findById(account.id)).refresh_token).toBe(
        'one-time-refresh'
      );
      await expect(local.retrieveAccessToken(account)).resolves.toMatchObject({
        access_token: 'recovered',
      });
      expect(refresh).toHaveBeenCalledTimes(2);

      // A settled promise must never serve a token from a removed vault record.
      await secrets.deleteById(account.id);
      await expect(local.retrieveAccessToken(backend)).rejects.toMatchObject({ status: 404 });
    }));
});
