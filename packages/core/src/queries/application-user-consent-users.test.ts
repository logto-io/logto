import { createMockPool, createMockQueryResult, type QueryResultRow } from '@silverhand/slonik';

import { type QueryType } from '#src/utils/test-utils.js';

import { createApplicationUserConsentUserQueries } from './application-user-consent-users.js';

const { jest } = import.meta;
const query: jest.MockedFunction<QueryType> = jest.fn();
const { findConsent, upsertConsentedScopes } = createApplicationUserConsentUserQueries(
  createMockPool({ query: async (statement, values) => query(statement, values) })
);
const applicationId = 'taskboard';
const userId = 'alice';
const indicator = 'https://tasks.example.com';
const firstApproval: Record<string, unknown> = {
  applicationId,
  userId,
  createdAt: 1_700_000_000_900,
  resourceScopes: { [indicator]: ['read'] },
};
const existing = createMockQueryResult([firstApproval as QueryResultRow]);

afterEach(() => {
  query.mockReset();
  jest.restoreAllMocks();
});

it('keeps older Grants on legacy rules and applies consent from the same second onward', async () => {
  query.mockResolvedValueOnce(createMockQueryResult([])).mockResolvedValue(existing);

  await expect(findConsent(applicationId, userId, 1_700_000_000)).resolves.toBeNull();
  await expect(findConsent(applicationId, userId, 1_699_999_999)).resolves.toBeNull();
  await expect(findConsent(applicationId, userId, 1_700_000_000)).resolves.toEqual(firstApproval);
  await expect(findConsent(applicationId, userId, 1_700_000_001)).resolves.toEqual(firstApproval);
});

it('merges API scopes per resource without changing the first approval time', async () => {
  jest.spyOn(Date, 'now').mockReturnValue(1_700_000_123_999);
  query
    .mockResolvedValueOnce(createMockQueryResult([{ id: userId }]))
    .mockResolvedValueOnce(existing)
    .mockResolvedValueOnce(createMockQueryResult([]));

  await upsertConsentedScopes({
    applicationId,
    userId,
    resourceScopes: { [indicator]: ['write', 'write'], 'https://billing.example.com': ['pay'] },
  });

  expect(query).toHaveBeenLastCalledWith(
    expect.stringMatching(/do update set "resource_scopes" = excluded\."resource_scopes"\s*$/),
    [
      applicationId,
      userId,
      JSON.stringify({ [indicator]: ['read', 'write'], 'https://billing.example.com': ['pay'] }),
      1_700_000_123,
    ]
  );
});
