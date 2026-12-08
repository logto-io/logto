import type { AlterationScript } from '../lib/types/alteration.js';

import {
  backfillOrgConsentScopesDown,
  backfillOrgConsentScopesUp,
} from './utils/1796724560-backfill-org-consent-scopes.js';

const alteration: AlterationScript = {
  up: async (connection) => {
    await backfillOrgConsentScopesUp(connection);
  },
  down: async (connection) => {
    await backfillOrgConsentScopesDown(connection);
  },
};

export default alteration;
