import { createMockPool, createMockQueryResult } from '@silverhand/slonik';
import { describe, expect, it, vi } from 'vitest';

import {
  backfillOrgConsentScopesDown,
  backfillOrgConsentScopesUp,
} from './1796724560-backfill-org-consent-scopes.js';

const createCapturingPool = (remainingNullCount: number | string = 0) => {
  const statements: string[] = [];
  const query = vi.fn(async (statement: string) => {
    // eslint-disable-next-line @silverhand/fp/no-mutating-methods -- collect executed statements in order
    statements.push(statement);

    if (statement.includes('select count(*)')) {
      return createMockQueryResult([{ count: remainingNullCount }]);
    }

    return createMockQueryResult([]);
  });

  return {
    pool: createMockPool({ query }),
    statements,
  };
};

describe('backfillOrgConsentScopesUp()', () => {
  it('disables local statement_timeout, backfills NULL rows from app config only, verifies zero NULLs, and tightens constraints', async () => {
    const { pool, statements } = createCapturingPool(0);

    await backfillOrgConsentScopesUp(pool);

    expect(statements).toHaveLength(4);

    // 1. Disable statement_timeout locally inside the transaction
    expect(statements[0]).toContain('set local statement_timeout = 0');

    // 2. Pure app-config backfill targeting only rows with NULL organization_scopes
    const backfillSql = statements[1] ?? '';
    expect(backfillSql).toContain('application_user_consent_organization_scopes');
    expect(backfillSql).toContain('organization_scopes as os');
    expect(backfillSql).toContain('os.tenant_id = aucos.tenant_id');
    expect(backfillSql).toContain('os.id = aucos.organization_scope_id');
    expect(backfillSql).toContain('jsonb_agg(distinct os.name order by os.name)');
    expect(backfillSql).toContain('application_user_consent_organization_resource_scopes');
    expect(backfillSql).toContain('scopes as s');
    expect(backfillSql).toContain('s.tenant_id = aucors.tenant_id');
    expect(backfillSql).toContain('s.id = aucors.scope_id');
    expect(backfillSql).toContain('resources as r');
    expect(backfillSql).toContain('r.tenant_id = s.tenant_id');
    expect(backfillSql).toContain('r.id = s.resource_id');
    expect(backfillSql).toContain('jsonb_agg(distinct s.name order by s.name)');
    expect(backfillSql).toContain('jsonb_object_agg(indicator, scope_names)');
    expect(backfillSql).toContain("coalesce(app_org_scopes.organization_scopes, '[]'::jsonb)");
    expect(backfillSql).toContain("coalesce(app_resource_scopes.resource_scopes, '{}'::jsonb)");
    expect(backfillSql).toContain('update application_user_consent_organizations as target');
    expect(backfillSql).toContain('target.organization_scopes is null');
    expect(backfillSql).not.toContain('oidc_model_instances');

    // 3. Verify zero remaining NULL rows across both columns
    const verifySql = statements[2] ?? '';
    expect(verifySql).toContain('select count(*) as count');
    expect(verifySql).toContain('from application_user_consent_organizations');
    expect(verifySql).toContain('organization_scopes is null');
    expect(verifySql).toContain('resource_scopes is null');

    // 4. Drop temporary null-parity CHECK and tighten both columns to NOT NULL DEFAULT
    const alterSql = statements[3] ?? '';
    expect(alterSql).toContain('alter table application_user_consent_organizations');
    expect(alterSql).toContain(
      'drop constraint application_user_consent_organizations__scopes_null_parity'
    );
    expect(alterSql).toContain("alter column resource_scopes set default '{}'::jsonb");
    expect(alterSql).toContain('alter column resource_scopes set not null');
    expect(alterSql).toContain("alter column organization_scopes set default '[]'::jsonb");
    expect(alterSql).toContain('alter column organization_scopes set not null');
  });

  it('throws and skips constraint tightening when NULL rows remain after backfill (numeric count)', async () => {
    const { pool, statements } = createCapturingPool(3);

    await expect(backfillOrgConsentScopesUp(pool)).rejects.toThrow(
      /3 rows in application_user_consent_organizations still have null/
    );

    expect(statements).toHaveLength(3);
  });

  it('throws and skips constraint tightening when NULL rows remain after backfill (string count)', async () => {
    const { pool, statements } = createCapturingPool('1');

    await expect(backfillOrgConsentScopesUp(pool)).rejects.toThrow(
      /1 rows in application_user_consent_organizations still have null/
    );

    expect(statements).toHaveLength(3);
  });
});

describe('backfillOrgConsentScopesDown()', () => {
  it('drops NOT NULL and DEFAULT on both columns and restores the null-parity CHECK constraint', async () => {
    const { pool, statements } = createCapturingPool();

    await backfillOrgConsentScopesDown(pool);

    expect(statements).toHaveLength(1);
    const alterSql = statements[0] ?? '';
    expect(alterSql).toContain('alter table application_user_consent_organizations');
    expect(alterSql).toContain('alter column resource_scopes drop not null');
    expect(alterSql).toContain('alter column resource_scopes drop default');
    expect(alterSql).toContain('alter column organization_scopes drop not null');
    expect(alterSql).toContain('alter column organization_scopes drop default');
    expect(alterSql).toContain(
      'add constraint application_user_consent_organizations__scopes_null_parity'
    );
    expect(alterSql).toContain('check ((resource_scopes is null) = (organization_scopes is null))');
  });
});
