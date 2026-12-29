import { globSync } from 'node:fs';

import { assertEnv } from '@silverhand/essentials';
import {
  CheckIntegrityConstraintViolationError,
  createInterceptorsPreset,
  createPool,
  NotNullIntegrityConstraintViolationError,
  sql,
} from '@silverhand/slonik';
import { expect, it, onTestFinished, vi } from 'vitest';

import type { AlterationScript } from '../../lib/types/alteration.js';
import addScopeColumns from '../1.47.0-1796347176-add-organization-consent-scope-columns.js';

// Releases replace the `next` prefix with the package version.
const [filename] = globSync('*-1798534977-*.ts', { cwd: new URL('../', import.meta.url) });
const { default: backfill } = await vi.importActual<{ default: AlterationScript }>(
  `../${filename}`
);

it.skipIf(!process.env.CONCURRENCY_TEST_DB_URL)(
  'refreshes every organization approval and allows rollback only when the table is empty',
  async () => {
    const pool = await createPool(assertEnv('CONCURRENCY_TEST_DB_URL'), {
      interceptors: createInterceptorsPreset(),
    });
    onTestFinished(async () => pool.end());

    await pool.transaction(async (connection) => {
      // Keep both alterations isolated from the seeded tables and future schema changes.
      await connection.query(sql`
        set local search_path = pg_temp;
        create temp table application_user_consent_organizations (
          tenant_id text, application_id text, organization_id text, user_id text
        );
        create temp table application_user_consent_organization_scopes (
          tenant_id text, application_id text, organization_scope_id text
        );
        create temp table application_user_consent_organization_resource_scopes (
          tenant_id text, application_id text, scope_id text
        );
        create temp table organization_scopes (tenant_id text, id text, name text);
        create temp table resources (tenant_id text, id text, indicator text);
        create temp table scopes (tenant_id text, id text, resource_id text, name text);

        insert into organization_scopes values
          ('one', 'view', 'view:members'), ('one', 'add', 'add:members'), ('two', 'list', 'list:teams');
        insert into application_user_consent_organization_scopes values
          ('one', 'board', 'view'), ('two', 'planner', 'list');
        insert into resources values
          ('one', 'projects', 'https://api.example.com'), ('two', 'teams', 'https://api.example.com');
        insert into scopes values
          ('one', 'p1', 'projects', 'write'), ('one', 'p2', 'projects', 'read'),
          ('one', 'p3', 'projects', 'delete'), ('two', 't1', 'teams', 'list');
        insert into application_user_consent_organization_resource_scopes values
          ('one', 'board', 'p1'), ('one', 'board', 'p2'), ('two', 'planner', 't1');
      `);
      await addScopeColumns.up(connection);
      await connection.query(sql`
        insert into application_user_consent_organizations
          (tenant_id, application_id, organization_id, user_id, organization_scopes, resource_scopes)
        values
          ('one', 'board', 'missing', 'alice', null, null),
          ('one', 'board', 'empty', 'alice', '[]', '{}'),
          ('one', 'board', 'stale', 'alice', '["view:members"]', '{"https://api.example.com":["read"]}'),
          ('one', 'board', 'disabled', 'alice', '["add:members"]', '{"https://api.example.com":["delete"]}'),
          ('one', 'unconfigured', 'sales', 'alice', '["old"]', '{"https://api.example.com":["old"]}'),
          ('two', 'planner', 'teams', 'bob', null, null)
      `);

      await backfill.up(connection);
      const approvals = sql`
        select organization_id, organization_scopes, resource_scopes
        from application_user_consent_organizations order by organization_id
      `;
      const board = {
        organizationScopes: ['view:members'],
        resourceScopes: { 'https://api.example.com': ['read', 'write'] },
      };
      const snapshots = await connection.any(approvals);
      expect(snapshots).toEqual([
        { organizationId: 'disabled', ...board },
        { organizationId: 'empty', ...board },
        { organizationId: 'missing', ...board },
        { organizationId: 'sales', organizationScopes: [], resourceScopes: {} },
        { organizationId: 'stale', ...board },
        {
          organizationId: 'teams',
          organizationScopes: ['list:teams'],
          resourceScopes: { 'https://api.example.com': ['list'] },
        },
      ]);

      const useDefaults = sql`
        update application_user_consent_organizations
        set organization_scopes = default, resource_scopes = default
        where organization_id = 'sales' returning organization_scopes, resource_scopes
      `;
      const clearColumn = async (column: string) =>
        connection.transaction(async (tx) =>
          tx.query(sql`
            update application_user_consent_organizations set ${sql.identifier([column])} = null
            where organization_id = 'missing'
          `)
        );
      expect(await connection.one(useDefaults)).toEqual({
        organizationScopes: [],
        resourceScopes: {},
      });

      await expect(connection.transaction(backfill.down)).rejects.toThrow(
        'Cannot roll back while organization consent records exist'
      );
      expect(await connection.any(approvals)).toEqual(snapshots);
      await expect(clearColumn('organization_scopes')).rejects.toThrow(
        NotNullIntegrityConstraintViolationError
      );
      await expect(clearColumn('resource_scopes')).rejects.toThrow(
        NotNullIntegrityConstraintViolationError
      );

      await connection.query(sql`truncate application_user_consent_organizations`);
      await backfill.down(connection);
      await connection.query(sql`
        insert into application_user_consent_organizations
          (organization_id, organization_scopes, resource_scopes)
        values ('sales', '[]', '{}'), ('missing', '[]', '{}')
      `);
      expect(await connection.one(useDefaults)).toEqual({
        organizationScopes: null,
        resourceScopes: null,
      });
      await expect(clearColumn('resource_scopes')).rejects.toThrow(
        CheckIntegrityConstraintViolationError
      );
    });
  }
);
