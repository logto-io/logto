import { sql } from '@silverhand/slonik';

import type { AlterationScript } from '../lib/types/alteration.js';

const alteration: AlterationScript = {
  up: async (pool) => {
    await pool.query(sql`
      alter table application_user_consent_organizations
        add column resource_scopes jsonb,
        add column organization_scopes jsonb,
        add constraint application_user_consent_organizations__scopes_null_parity
          check ((resource_scopes is null) = (organization_scopes is null));
    `);
  },
  down: async (pool) => {
    await pool.query(sql`
      alter table application_user_consent_organizations
        drop constraint application_user_consent_organizations__scopes_null_parity,
        drop column resource_scopes,
        drop column organization_scopes;
    `);
  },
};

export default alteration;
