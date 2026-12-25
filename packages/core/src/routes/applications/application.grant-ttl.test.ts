import type { Application, CreateApplication } from '@logto/schemas';
import { ApplicationType } from '@logto/schemas';
import { pickDefault } from '@logto/shared/esm';

import { mockApplication } from '#src/__mocks__/index.js';
import koaErrorHandler from '#src/middleware/koa-error-handler.js';
import koaI18next from '#src/middleware/koa-i18next.js';
import { mockIdGenerators } from '#src/test-utils/nanoid.js';
import { createMockQuotaLibrary } from '#src/test-utils/quota.js';
import { MockTenant } from '#src/test-utils/tenant.js';

const { jest } = import.meta;

await mockIdGenerators();

const updateApplicationById = jest.fn(
  async (_, data: Partial<CreateApplication>): Promise<Application> => ({
    ...mockApplication,
    ...data,
  })
);

const tenantContext = new MockTenant(
  undefined,
  {
    applications: {
      findApplicationById: jest.fn(async () => mockApplication),
      insertApplication: jest.fn(
        async (body: CreateApplication): Promise<Application> => ({
          ...mockApplication,
          ...body,
          oidcClientMetadata: {
            ...mockApplication.oidcClientMetadata,
            ...body.oidcClientMetadata,
          },
          customClientMetadata: {
            ...mockApplication.customClientMetadata,
            ...body.customClientMetadata,
          },
        })
      ),
      updateApplicationById,
    },
    applicationSecrets: { insert: jest.fn() },
  },
  undefined,
  {
    quota: createMockQuotaLibrary(),
  }
);

const { createRequester } = await import('#src/utils/test-utils.js');
const applicationRoutes = await pickDefault(import('./application.js'));

describe('application route grantTtlInDays', () => {
  const applicationRequest = createRequester({
    authedRoutes: applicationRoutes,
    tenantContext,
    middlewares: [koaI18next(), koaErrorHandler()],
  });

  afterEach(() => {
    updateApplicationById.mockClear();
  });

  it('POST /applications accepts grantTtlInDays independently of refreshTokenTtlInDays', async () => {
    const response = await applicationRequest.post('/applications').send({
      name: 'GrantTtlApp',
      type: ApplicationType.Traditional,
      customClientMetadata: {
        refreshTokenTtlInDays: 30,
        grantTtlInDays: 7,
      },
    });

    expect(response.status).toEqual(200);
    expect(response.body.customClientMetadata).toMatchObject({
      refreshTokenTtlInDays: 30,
      grantTtlInDays: 7,
    });
  });

  it('PATCH /applications/:id accepts grantTtlInDays and allows omitting it', async () => {
    const setResponse = await applicationRequest.patch('/applications/foo').send({
      customClientMetadata: {
        grantTtlInDays: 365,
      },
    });

    expect(setResponse.status).toEqual(200);
    expect(setResponse.body.customClientMetadata).toEqual({ grantTtlInDays: 365 });

    const clearResponse = await applicationRequest.patch('/applications/foo').send({
      customClientMetadata: {
        refreshTokenTtlInDays: 14,
      },
    });

    expect(clearResponse.status).toEqual(200);
    expect(clearResponse.body.customClientMetadata).toEqual({ refreshTokenTtlInDays: 14 });
    expect(updateApplicationById).toHaveBeenLastCalledWith(
      'foo',
      { customClientMetadata: { refreshTokenTtlInDays: 14 } },
      'replace'
    );
  });

  it.each([0, 366, 1.5, '30'])('rejects invalid grantTtlInDays %p with 400', async (value) => {
    const postResponse = await applicationRequest.post('/applications').send({
      name: 'GrantTtlApp',
      type: ApplicationType.Traditional,
      customClientMetadata: { grantTtlInDays: value },
    });
    expect(postResponse.status).toEqual(400);
    expect(postResponse.body).toMatchObject({ code: 'guard.invalid_input' });

    const patchResponse = await applicationRequest.patch('/applications/foo').send({
      customClientMetadata: { grantTtlInDays: value },
    });
    expect(patchResponse.status).toEqual(400);
    expect(patchResponse.body).toMatchObject({ code: 'guard.invalid_input' });
  });
});
