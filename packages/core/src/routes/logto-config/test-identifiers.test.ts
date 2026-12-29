import { type TestIdentifiersConfig } from '@logto/schemas';
import { pickDefault } from '@logto/shared/esm';

import { MockTenant } from '#src/test-utils/tenant.js';
import { createRequester } from '#src/utils/test-utils.js';

const { jest } = import.meta;

const logtoConfigQueries = {
  getTestIdentifiersConfig: jest.fn(
    async (): Promise<TestIdentifiersConfig> => ({ identifiers: [] })
  ),
  upsertTestIdentifiersConfig: jest.fn(),
};

const testIdentifiersRoutes = await pickDefault(import('./test-identifiers.js'));

describe('test identifiers routes', () => {
  const routeRequester = createRequester({
    authedRoutes: testIdentifiersRoutes,
    tenantContext: new MockTenant(undefined, { logtoConfigs: logtoConfigQueries }),
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('returns an empty list by default', async () => {
    const response = await routeRequester.get('/configs/test-identifiers');

    expect(response.status).toEqual(200);
    expect(response.body).toEqual({ identifiers: [] });
  });

  it('replaces the list', async () => {
    const config = {
      identifiers: [
        { phone: '16502530000', code: '123456' },
        { email: 'reviewer@example.com', code: '000000', expiresAt: 1_900_000_000_000 },
      ],
    };
    const response = await routeRequester.put('/configs/test-identifiers').send(config);

    expect(response.status).toEqual(200);
    expect(response.body).toEqual(config);
    expect(logtoConfigQueries.upsertTestIdentifiersConfig).toHaveBeenCalledWith(config);
  });

  it.each([
    { phone: '16502530000', code: '12345' },
    { phone: '16502530000', code: 'abcdef' },
    { phone: '+16502530000', code: '123456' },
    { email: 'reviewer', code: '123456' },
    { code: '123456' },
  ])('rejects invalid item %p', async (identifier) => {
    const response = await routeRequester
      .put('/configs/test-identifiers')
      .send({ identifiers: [identifier] });

    expect(response.status).toEqual(400);
    expect(logtoConfigQueries.upsertTestIdentifiersConfig).not.toHaveBeenCalled();
  });

  it('rejects more than 100 identifiers', async () => {
    const response = await routeRequester.put('/configs/test-identifiers').send({
      identifiers: Array.from({ length: 101 }, (_, index) => ({
        email: `reviewer${index}@example.com`,
        code: '123456',
      })),
    });

    expect(response.status).toEqual(400);
    expect(logtoConfigQueries.upsertTestIdentifiersConfig).not.toHaveBeenCalled();
  });

  it('rejects duplicate identifiers', async () => {
    const response = await routeRequester.put('/configs/test-identifiers').send({
      identifiers: [
        { email: 'reviewer@example.com', code: '123456' },
        { email: 'Reviewer@Example.com', code: '654321' },
      ],
    });

    expect(response.status).toEqual(422);
    expect(logtoConfigQueries.upsertTestIdentifiersConfig).not.toHaveBeenCalled();
  });
});
