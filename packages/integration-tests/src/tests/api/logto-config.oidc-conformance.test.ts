import { oidcApi } from '#src/api/api.js';
import {
  deleteUser,
  getOidcConformanceConfig,
  getUser,
  updateOidcConformanceConfig,
} from '#src/api/index.js';
import { initExperienceClient, processSession } from '#src/helpers/client.js';
import { identifyUserWithUsernamePassword } from '#src/helpers/experience/index.js';
import { createUserByAdmin } from '#src/helpers/index.js';
import {
  devFeatureDisabledTest,
  devFeatureTest,
  generatePassword,
  generateUsername,
} from '#src/utils.js';

// DEV: OIDC conformance
devFeatureDisabledTest.it('does not expose the OIDC conformance config routes', async () => {
  const notFound = { response: { status: 404 } };
  await expect(getOidcConformanceConfig()).rejects.toMatchObject(notFound);
  await expect(updateOidcConformanceConfig({ updatedAtInSeconds: true })).rejects.toMatchObject(
    notFound
  );
});

devFeatureTest.describe('OIDC conformance config', () => {
  it('uses seconds for new tenants and applies changes to the next userinfo request', async () => {
    const original = await getOidcConformanceConfig();
    expect(original).toEqual({ updatedAtInSeconds: true });

    const username = generateUsername();
    const password = generatePassword();
    const { id } = await createUserByAdmin({ username, password });

    try {
      const client = await initExperienceClient({ config: { scopes: ['profile'] } });
      await identifyUserWithUsernamePassword(client, username, password);
      const { redirectTo } = await client.submitInteraction();
      await processSession(client, redirectTo);

      const accessToken = await client.getAccessToken();
      const getUserinfo = async () =>
        oidcApi.get('me', { headers: { Authorization: `Bearer ${accessToken}` } }).json();
      const { createdAt, updatedAt } = await getUser(id);
      const claims = { created_at: createdAt, updated_at: Math.floor(updatedAt / 1000) };

      await expect(client.getIdTokenClaims()).resolves.toMatchObject(claims);
      await expect(getUserinfo()).resolves.toMatchObject(claims);

      const disabled = { updatedAtInSeconds: false };
      await expect(updateOidcConformanceConfig(disabled)).resolves.toEqual(disabled);
      await expect(getOidcConformanceConfig()).resolves.toEqual(disabled);
      await expect(getUserinfo()).resolves.toMatchObject({
        created_at: createdAt,
        updated_at: updatedAt,
      });

      await expect(updateOidcConformanceConfig(original)).resolves.toEqual(original);
      await expect(updateOidcConformanceConfig({})).resolves.toEqual(original);
      await expect(getUserinfo()).resolves.toMatchObject(claims);
    } finally {
      await Promise.all([updateOidcConformanceConfig(original), deleteUser(id)]);
    }
  });
});
