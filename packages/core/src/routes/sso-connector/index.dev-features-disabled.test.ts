import { type CreateSsoConnector, type SsoConnector } from '@logto/schemas';
import { pickDefault } from '@logto/shared/esm';

import { mockSsoConnector } from '#src/__mocks__/sso.js';
import { setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { createMockQuotaLibrary } from '#src/test-utils/quota.js';
import { MockTenant } from '#src/test-utils/tenant.js';
import { createRequester } from '#src/utils/test-utils.js';

const { jest } = import.meta;

// The request guards read the flag when the route module loads.
setDevFeaturesEnabled(false);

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

describe('SSO connector bypassMfa with dev features disabled', () => {
  const request = createRequester({ authedRoutes: ssoConnectorRoutes, tenantContext });
  const { providerName, connectorName, id } = mockSsoConnector;
  const patchPath = `/sso-connectors/${id}`;

  afterEach(() => {
    jest.clearAllMocks();
  });

  it.each([false, null])('leaves the column unset when created with %s', async (bypassMfa) => {
    const response = await request
      .post('/sso-connectors')
      .send({ providerName, connectorName, bypassMfa });

    expect(response.status).toBe(200);
    expect(insert.mock.calls[0]?.[0]).not.toHaveProperty('bypassMfa');
  });

  it('writes nothing when the field is the only change', async () => {
    const response = await request.patch(patchPath).send({ bypassMfa: false });

    expect(response.status).toBe(200);
    expect(updateById).not.toHaveBeenCalled();
  });
});
