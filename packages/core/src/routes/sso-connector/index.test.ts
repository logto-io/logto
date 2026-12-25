import { type CreateSsoConnector, type SsoConnector } from '@logto/schemas';
import { pickDefault } from '@logto/shared/esm';

import { mockSsoConnector } from '#src/__mocks__/sso.js';
import { createMockQuotaLibrary } from '#src/test-utils/quota.js';
import { MockTenant } from '#src/test-utils/tenant.js';
import { createRequester } from '#src/utils/test-utils.js';

const { jest } = import.meta;

const insert = jest.fn(
  async (data: CreateSsoConnector): Promise<SsoConnector> => ({ ...mockSsoConnector, ...data })
);
const updateById = jest.fn(
  async (id: string, data: Partial<SsoConnector>): Promise<SsoConnector> => ({
    ...mockSsoConnector,
    ...data,
    id,
  })
);

const tenantContext = new MockTenant(
  undefined,
  { ssoConnectors: { insert, updateById, findByConnectorName: jest.fn() } },
  undefined,
  {
    quota: createMockQuotaLibrary(),
    ssoConnectors: { getSsoConnectorById: jest.fn(async () => mockSsoConnector) },
  }
);

const ssoConnectorRoutes = await pickDefault(import('./index.js'));

describe('SSO connector bypassMfa', () => {
  const request = createRequester({ authedRoutes: ssoConnectorRoutes, tenantContext });
  const { providerName, connectorName, id } = mockSsoConnector;
  const patchPath = `/sso-connectors/${id}`;

  afterEach(() => {
    jest.clearAllMocks();
  });

  it.each([
    { sent: undefined, stored: false },
    { sent: false, stored: false },
    { sent: true, stored: true },
  ])('stores $stored when a connector is created with $sent', async ({ sent, stored }) => {
    const response = await request
      .post('/sso-connectors')
      .send({ providerName, connectorName, bypassMfa: sent });

    expect(response.status).toBe(200);
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ bypassMfa: stored }));
  });

  it('does not write the field on an update without it', async () => {
    const response = await request.patch(patchPath).send({ syncProfile: false });

    expect(response.status).toBe(200);
    expect(updateById).toHaveBeenCalledWith(id, { syncProfile: false });
  });

  it('updates the value when the field is sent', async () => {
    const response = await request.patch(patchPath).send({ bypassMfa: false });

    expect(response.status).toBe(200);
    expect(updateById).toHaveBeenCalledWith(id, { bypassMfa: false });
  });

  it('rejects null', async () => {
    const created = await request
      .post('/sso-connectors')
      .send({ providerName, connectorName, bypassMfa: null });
    const updated = await request.patch(patchPath).send({ bypassMfa: null });

    expect(created.status).toBe(400);
    expect(updated.status).toBe(400);
    expect(insert).not.toHaveBeenCalled();
    expect(updateById).not.toHaveBeenCalled();
  });
});
