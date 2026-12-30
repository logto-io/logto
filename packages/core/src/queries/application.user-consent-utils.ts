import { type ConsentedResourceScopes, Users } from '@logto/schemas';
import { deduplicate } from '@silverhand/essentials';
import { sql } from '@silverhand/slonik';

import { convertToIdentifiers } from '#src/utils/sql.js';

const users = convertToIdentifiers(Users);

/** Serialize consent changes even when two sessions are creating the first row. */
export const lockUserQuery = (userId: string) => sql`
  select id
  from ${users.table}
  where ${users.fields.id} = ${userId}
  for update
`;

export const mergeConsentedResourceScopes = (
  existing: ConsentedResourceScopes,
  incoming: ConsentedResourceScopes
): ConsentedResourceScopes =>
  Object.fromEntries(
    deduplicate([...Object.keys(existing), ...Object.keys(incoming)]).flatMap((indicator) => {
      const scopes = deduplicate([
        ...(existing[indicator] ?? []),
        ...(incoming[indicator] ?? []),
      ]).toSorted();
      return scopes.length > 0 ? [[indicator, scopes]] : [];
    })
  );
