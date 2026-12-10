import { defaultTenantId } from '@logto/schemas';
import { generateStandardId } from '@logto/shared';
import { assertEnv } from '@silverhand/essentials';
import { createPool, sql } from '@silverhand/slonik';

import { runAsTenant } from '#src/helpers/tenant-role.js';

it('rejects a provider-token grant for a first-party SPA at the database boundary', async () => {
  const pool = await createPool(assertEnv('DB_URL'));
  const applicationId = generateStandardId();
  const connectorId = generateStandardId();
  try {
    await expect(
      runAsTenant(pool, defaultTenantId, async (transaction) => {
        await transaction.query(sql`
          insert into applications (id, name, secret, type, oidc_client_metadata)
          values (${applicationId}, 'Test SPA', '', 'SPA', '{}')
        `);
        await transaction.query(sql`
          insert into connectors (id, connector_id) values (${connectorId}, 'test-social')
        `);
        await transaction.query(sql`
          insert into application_provider_token_grants (application_id, connector_id)
          values (${applicationId}, ${connectorId})
        `);
        // Roll back the fixtures even if a regression allows the grant.
        throw new Error('The database accepted a provider-token grant for a SPA');
      })
    ).rejects.toMatchObject({ constraint: 'application_type' });
  } finally {
    await pool.end();
  }
});
