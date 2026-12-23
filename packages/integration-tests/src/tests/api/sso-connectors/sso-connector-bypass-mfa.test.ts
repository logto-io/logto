import { SsoProviderName } from '@logto/schemas';

import { authedAdminApi } from '#src/api/api.js';
import { SsoConnectorApi } from '#src/api/sso-connector.js';
import { expectRejects } from '#src/helpers/index.js';
import { devFeatureDisabledTest, devFeatureTest, randomString } from '#src/utils.js';

const ssoConnectorApi = new SsoConnectorApi();

const newConnector = () => ({
  providerName: SsoProviderName.OIDC,
  connectorName: `bypass-mfa-${randomString()}`,
});

afterEach(async () => {
  await ssoConnectorApi.cleanUp();
});

devFeatureTest.describe('SSO connector bypassMfa', () => {
  it.each([
    { sent: undefined, stored: false },
    { sent: true, stored: true },
  ])('stores $stored when created with $sent and keeps it on update', async ({ sent, stored }) => {
    const created = await ssoConnectorApi.create({ ...newConnector(), bypassMfa: sent });
    expect(created.bypassMfa).toBe(stored);

    await ssoConnectorApi.update(created.id, { syncProfile: true });
    await expect(ssoConnectorApi.getSsoConnectorById(created.id)).resolves.toHaveProperty(
      'bypassMfa',
      stored
    );
  });

  it('updates the value when the field is sent', async () => {
    const { id } = await ssoConnectorApi.create({ ...newConnector(), bypassMfa: true });

    await expect(ssoConnectorApi.update(id, { bypassMfa: false })).resolves.toHaveProperty(
      'bypassMfa',
      false
    );
  });

  it('rejects null', async () => {
    const invalidInput = { code: 'guard.invalid_input', status: 400 };

    await expectRejects(
      authedAdminApi.post('sso-connectors', { json: { ...newConnector(), bypassMfa: null } }),
      invalidInput
    );
    await expectRejects(
      authedAdminApi.patch('sso-connectors/any-id', { json: { bypassMfa: null } }),
      invalidInput
    );
  });
});

devFeatureDisabledTest.describe('SSO connector bypassMfa (dev features disabled)', () => {
  it('ignores the field on create and update', async () => {
    const created = await ssoConnectorApi.create({ ...newConnector(), bypassMfa: false });
    expect(created.bypassMfa).toBe(true);

    const updated = await ssoConnectorApi.update(created.id, {
      bypassMfa: false,
      syncProfile: true,
    });
    expect(updated).toMatchObject({ bypassMfa: true, syncProfile: true });
  });
});
