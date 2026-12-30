import { DomainStatus } from '@logto/schemas';
import { createMockUtils } from '@logto/shared/esm';
import { createMockPool, createMockQueryResult } from '@silverhand/slonik';
import { got, Options, RequestError as GotRequestError } from 'got';
import Sinon from 'sinon';

import {
  mockCloudflareDataActive,
  mockCloudflareData,
  mockDomain,
  mockDomainWithCloudflareData,
} from '#src/__mocks__/domain.js';
import type { QueryType } from '#src/utils/test-utils.js';

const { jest } = import.meta;
const { mockEsmWithActual } = createMockUtils(jest);
// Exercise the real Cloudflare response mapping with a mocked HTTP transport.
const deleteRequest = jest.fn();
await mockEsmWithActual('got', () => ({ got: { ...got, delete: deleteRequest } }));
await mockEsmWithActual('#src/utils/cloudflare/consts.js', () => ({
  baseUrl: new URL('https://example.invalid/'),
}));
const { getCustomHostname } = await mockEsmWithActual('#src/utils/cloudflare/index.js', () => ({
  getCustomHostname: jest.fn(),
}));
const { clearCustomDomainCache } = await mockEsmWithActual('#src/utils/tenant.js', () => ({
  clearCustomDomainCache: jest.fn(),
}));
const { default: RequestError } = await import('#src/errors/RequestError/index.js');
const { MockWellKnownCache } = await import('#src/test-utils/tenant.js');
const { default: Queries } = await import('#src/tenants/Queries.js');
const { default: SystemContext } = await import('#src/tenants/SystemContext.js');
const { EnvSet } = await import('#src/env-set/index.js');
const { createDomainLibrary } = await import('./domain.js');
const active = { id: mockDomain.id, status: DomainStatus.Active };
const disabled = { isDefaultDomainEnabled: false };
const enabled = { isDefaultDomainEnabled: true };
const required = { code: 'domain.active_custom_domain_required', status: 422 };

const stale = { domainId: active.id, createdAt: 1 };
const other = { domainId: 'other', createdAt: 1 };
const interrupted = { ...enabled, pendingDeletions: { original: stale } };
const empty = createMockQueryResult([]);
const stateRow = (value: typeof enabled & { pendingDeletions?: Record<string, typeof stale> }) =>
  // @ts-expect-error -- Slonik types mock rows as primitives, but PostgreSQL returns a parsed JSONB object.
  createMockQueryResult([{ value }]);

const setup = () => {
  const query: jest.MockedFunction<QueryType> = jest.fn();
  const pool = createMockPool({ query });
  const queries = new Queries(pool, new MockWellKnownCache());
  const findDomain = Sinon.stub(queries.domains, 'findDomain');
  Sinon.stub(queries.domains, 'findDomainById').resolves(mockDomainWithCloudflareData);
  Sinon.stub(queries.domains, 'updateDomainById').callsFake(async (_, data) => ({
    ...mockDomainWithCloudflareData,
    ...data,
  }));
  const lockState = (state: Parameters<typeof stateRow>[0]) =>
    query.mockResolvedValueOnce(empty).mockResolvedValueOnce(stateRow(state));
  return { query, lockState, findDomain, ...createDomainLibrary(queries, 'mock_id') };
};

beforeEach(() => {
  Sinon.stub(EnvSet, 'values').value({
    ...EnvSet.values,
    isIntegrationTest: false,
    isCloud: true,
    isDevFeaturesEnabled: true,
  });
  deleteRequest.mockResolvedValue({ ok: true });
  Sinon.stub(SystemContext, 'shared').value({
    hostnameProviderConfig: {
      zoneId: 'test',
      apiToken: '',
    },
  });
});

afterEach(() => {
  clearCustomDomainCache.mockReset();
  deleteRequest.mockReset();
  getCustomHostname.mockReset();
  Sinon.restore();
});

it('defaults to enabled, invalidates cached settings and allows recovery without any active domain', async () => {
  const { query, lockState, getDefaultDomainConfig, updateDefaultDomainConfig } = setup();
  query.mockResolvedValueOnce(empty);
  await expect(getDefaultDomainConfig()).resolves.toEqual(enabled);
  await expect(getDefaultDomainConfig()).resolves.toEqual(enabled);
  expect(query).toHaveBeenCalledTimes(1);
  lockState(enabled)
    .mockResolvedValueOnce(createMockQueryResult([active]))
    .mockResolvedValueOnce(empty);
  await updateDefaultDomainConfig(disabled);
  query.mockResolvedValueOnce(stateRow({ ...disabled, pendingDeletions: { request: stale } }));
  await expect(getDefaultDomainConfig()).resolves.toEqual(disabled);
  lockState(disabled).mockResolvedValueOnce(empty).mockResolvedValueOnce(empty);
  await updateDefaultDomainConfig(enabled);
  query.mockResolvedValueOnce(empty);
  await expect(getDefaultDomainConfig()).resolves.toEqual(enabled);
});

it('requires an active custom domain, even when there are pending domains', async () => {
  const { lockState, updateDefaultDomainConfig } = setup();
  lockState(enabled).mockResolvedValueOnce(
    createMockQueryResult([{ id: mockDomain.id, status: DomainStatus.PendingVerification }])
  );
  await expect(updateDefaultDomainConfig(disabled)).rejects.toMatchObject(required);
});

it('cannot disable the default domain while the only active domain is being deleted', async () => {
  const { lockState, updateDefaultDomainConfig } = setup();
  lockState({ ...enabled, pendingDeletions: { request: stale } }).mockResolvedValueOnce(
    createMockQueryResult([active])
  );
  await expect(updateDefaultDomainConfig(disabled)).rejects.toMatchObject(required);
});

it('cannot delete the last active domain, including when another deletion is pending', async () => {
  const timeout = Sinon.spy(AbortSignal, 'timeout');
  const { lockState, deleteDomain } = setup();
  lockState(disabled).mockResolvedValueOnce(
    createMockQueryResult([active, { id: 'other', status: DomainStatus.PendingVerification }])
  );
  await expect(deleteDomain(active.id)).rejects.toMatchObject(required);
  lockState({ ...disabled, pendingDeletions: { request: other } }).mockResolvedValueOnce(
    createMockQueryResult([active, { ...active, id: 'other' }])
  );
  await expect(deleteDomain(active.id)).rejects.toMatchObject(required);
  expect(deleteRequest).not.toHaveBeenCalled();
  expect(timeout.called).toBe(false);
});

it('blocks a deletion retry when the other domain is no longer active', async () => {
  const { lockState, deleteDomain } = setup();
  lockState({ ...disabled, pendingDeletions: { original: stale } }).mockResolvedValueOnce(
    createMockQueryResult([active, { id: 'other', status: DomainStatus.PendingVerification }])
  );

  await expect(deleteDomain(active.id)).rejects.toMatchObject(required);
  expect(deleteRequest).not.toHaveBeenCalled();
});

it('clears interrupted reservations on a successful deletion retry', async () => {
  const { lockState, query, deleteDomain } = setup();
  const state = { ...disabled, pendingDeletions: { interrupted: stale, concurrent: other } };
  lockState(state)
    .mockResolvedValueOnce(createMockQueryResult([active, { ...active, id: 'remaining' }]))
    .mockResolvedValueOnce(empty);
  lockState(state)
    .mockResolvedValueOnce(createMockQueryResult([active]))
    .mockResolvedValueOnce(empty);
  await deleteDomain(active.id);
  expect(deleteRequest).toHaveBeenCalledTimes(1);
  expect(query.mock.calls.at(-2)?.[0]).toContain('delete from');
  expect(query.mock.calls.at(-1)?.[1][0]).toEqual(
    JSON.stringify({
      ...disabled,
      pendingDeletions: { concurrent: other },
    })
  );
});

it.each([400, 403, 429])(
  'releases only its own reservation after a Cloudflare %i',
  async (statusCode) => {
    const { lockState, query, deleteDomain } = setup();
    const state = { ...enabled, pendingDeletions: { concurrent: stale } };
    lockState(state)
      .mockResolvedValueOnce(createMockQueryResult([active]))
      .mockResolvedValueOnce(empty);
    deleteRequest.mockImplementationOnce(async () => {
      const saved = query.mock.calls.at(-1)?.[1][0];
      if (typeof saved !== 'string') {
        throw new TypeError('Missing deletion reservation');
      }
      const reserved = JSON.parse(saved) as typeof state;
      expect(Object.values(reserved.pendingDeletions).map(({ domainId }) => domainId)).toEqual([
        active.id,
        active.id,
      ]);
      expect(Object.values(reserved.pendingDeletions)[1]?.createdAt).toBeGreaterThan(1);
      lockState(reserved).mockResolvedValueOnce(empty);
      return { ok: false, statusCode };
    });
    await expect(deleteDomain(active.id)).rejects.toMatchObject({
      code: 'domain.cloudflare_unknown_error',
      status: 500,
      upstreamStatus: statusCode,
    });
    expect(query.mock.calls.some(([sql]) => sql.includes('delete from'))).toBe(false);
    expect(query.mock.calls.at(-1)?.[1][0]).toEqual(JSON.stringify(state));
  }
);

it('keeps a timed-out deletion reserved until the next provider check', async () => {
  const { lockState, query, deleteDomain } = setup();
  lockState(enabled)
    .mockResolvedValueOnce(createMockQueryResult([active]))
    .mockResolvedValueOnce(empty);
  const timeout = new GotRequestError(
    'timeout',
    { code: 'ETIMEDOUT' },
    new Options({
      method: 'DELETE',
      url: 'https://example.com',
    })
  );
  deleteRequest.mockRejectedValueOnce(timeout);
  await expect(deleteDomain(active.id)).rejects.toBe(timeout);
  expect(deleteRequest.mock.calls[0]?.[1]).toHaveProperty('signal', expect.any(AbortSignal));
  expect(query).toHaveBeenCalledTimes(4);
});

it.each([500, 502, 504])('keeps a deletion reserved after a Cloudflare %i', async (statusCode) => {
  const { lockState, query, deleteDomain } = setup();
  lockState(enabled)
    .mockResolvedValueOnce(createMockQueryResult([active]))
    .mockResolvedValueOnce(empty);
  deleteRequest.mockResolvedValueOnce({ ok: false, statusCode });

  await expect(deleteDomain(active.id)).rejects.toMatchObject({
    code: 'domain.cloudflare_unknown_error',
    status: 500,
    upstreamStatus: statusCode,
  });
  expect(deleteRequest.mock.calls[0]?.[1]).toHaveProperty('retry.limit', 0);
  expect(query).toHaveBeenCalledTimes(4);
  expect(query.mock.calls.at(-1)?.[1][0]).toContain(active.id);
});

it('only releases stale reservations after Cloudflare confirms the hostname is active', async () => {
  const { lockState, query, syncDomainStatuses } = setup();
  const retry = { domainId: active.id, createdAt: Date.now() };
  query.mockResolvedValueOnce(stateRow(interrupted));
  lockState({
    ...enabled,
    pendingDeletions: { original: stale, retry, other },
  }).mockResolvedValueOnce(empty);
  getCustomHostname.mockResolvedValueOnce(mockCloudflareDataActive);
  const result = await syncDomainStatuses([mockDomainWithCloudflareData]);
  expect(result[0]?.status).toBe(DomainStatus.Active);
  expect(getCustomHostname).toHaveBeenCalledTimes(1);
  expect(query.mock.calls.at(-1)?.[1][0]).toEqual(
    JSON.stringify({
      ...enabled,
      pendingDeletions: { retry, other },
    })
  );
});

it('cleans up a stale local domain on a confirmed Cloudflare 404', async () => {
  const { lockState, query, syncDomainStatuses } = setup();
  query.mockResolvedValueOnce(stateRow(interrupted));
  lockState(interrupted)
    .mockResolvedValueOnce(createMockQueryResult([active]))
    .mockResolvedValueOnce(empty);
  getCustomHostname.mockRejectedValueOnce(new RequestError('domain.cloudflare_not_found'));
  await expect(syncDomainStatuses([mockDomainWithCloudflareData])).resolves.toEqual([]);
  expect(clearCustomDomainCache).toHaveBeenCalledWith(mockDomainWithCloudflareData.domain);
  expect(query.mock.calls.at(-2)?.[0]).toContain('delete from');
  expect(query.mock.calls.at(-1)?.[1][0]).toEqual(
    JSON.stringify({ ...enabled, pendingDeletions: {} })
  );
  expect(deleteRequest).not.toHaveBeenCalled();
});

it('does not finalize a newer deletion based on an earlier 404', async () => {
  const { lockState, query, findDomain, syncDomainStatuses } = setup();
  const current = { ...mockDomainWithCloudflareData, status: DomainStatus.Active };
  findDomain.resolves(current);
  query.mockResolvedValueOnce(stateRow(interrupted));
  lockState({
    ...enabled,
    pendingDeletions: { retry: { domainId: active.id, createdAt: Date.now() } },
  });
  getCustomHostname.mockRejectedValueOnce(new RequestError('domain.cloudflare_not_found'));
  await expect(syncDomainStatuses([mockDomainWithCloudflareData])).resolves.toEqual([current]);
  expect(clearCustomDomainCache).not.toHaveBeenCalled();
  expect(query).toHaveBeenCalledTimes(3);
});

it('does not restore a domain deleted by a concurrent retry', async () => {
  const { lockState, query, findDomain, syncDomainStatuses } = setup();
  query.mockResolvedValueOnce(stateRow(interrupted));
  lockState(enabled);
  findDomain.resolves(null);
  getCustomHostname.mockRejectedValueOnce(new RequestError('domain.cloudflare_not_found'));
  await expect(syncDomainStatuses([mockDomainWithCloudflareData])).resolves.toEqual([]);
  expect(clearCustomDomainCache).not.toHaveBeenCalled();
});

it('leaves recent or unconfirmed reservations alone', async () => {
  const { query, syncDomainStatuses } = setup();
  query
    .mockResolvedValueOnce(
      stateRow({
        ...enabled,
        pendingDeletions: { recent: { domainId: active.id, createdAt: Date.now() } },
      })
    )
    .mockResolvedValue(stateRow(interrupted));
  getCustomHostname
    .mockResolvedValueOnce(mockCloudflareDataActive)
    .mockResolvedValueOnce(mockCloudflareData)
    .mockRejectedValueOnce(new Error('provider unavailable'));
  await syncDomainStatuses([mockDomainWithCloudflareData]);
  await syncDomainStatuses([mockDomainWithCloudflareData]);
  await expect(syncDomainStatuses([mockDomainWithCloudflareData])).rejects.toThrow(
    'provider unavailable'
  );
  expect(query).toHaveBeenCalledTimes(3);
});
