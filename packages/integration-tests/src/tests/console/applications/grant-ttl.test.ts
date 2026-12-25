import { ApplicationType, defaultGrantTtlInDays } from '@logto/schemas';
import { assert } from '@silverhand/essentials';

import { createApplication, deleteApplication } from '#src/api/application.js';
import { logtoConsoleUrl } from '#src/constants.js';
import { expectToSaveChanges, goToAdminConsole, waitForToast } from '#src/ui-helpers/index.js';
import { appendPathname, dcls, expectNavigation, generateTestName } from '#src/utils.js';

const grantTtl = 'input[name="customClientMetadata.grantTtlInDays"]';
const refreshTtl = 'input[name="customClientMetadata.refreshTokenTtlInDays"]';
const notice = dcls('grantTtlNotice');

const createApp = async (type: ApplicationType, isDeviceFlow = false) =>
  createApplication(generateTestName(), type, {
    oidcClientMetadata: {
      redirectUris: isDeviceFlow ? [] : ['https://example.com/callback'],
      postLogoutRedirectUris: [],
    },
    customClientMetadata: isDeviceFlow ? { isDeviceFlow: true } : {},
  });

const openSettings = async (id: string) => {
  const url = appendPathname(`/console/applications/${id}/settings`, new URL(logtoConsoleUrl));
  await expectNavigation(page.goto(url.href));
  await page.waitForSelector(refreshTtl, { visible: true });
};

const expectGrantInput = async (value: string) => {
  const input = await page.waitForSelector(grantTtl, { visible: true });
  expect(await input?.evaluate(({ value, placeholder }) => ({ value, placeholder }))).toEqual({
    value,
    placeholder: String(defaultGrantTtlInDays),
  });
};

const saveSettings = async (id: string) => {
  const [response] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.request().method() === 'PATCH' &&
        new URL(response.url()).pathname.endsWith(`/api/applications/${id}`)
    ),
    expectToSaveChanges(page),
  ]);
  expect(response.status()).toBe(200);
  // Chromium can omit the body from the request event even for a successful PATCH.
  const data = await response.request().fetchPostData();
  assert(data, new Error('Missing application PATCH payload'));
  await waitForToast(page, { text: 'Saved' });
  const payload: unknown = JSON.parse(data);
  return payload;
};

beforeAll(async () => {
  await page.setViewport({ width: 1920, height: 1080 });
  await goToAdminConsole();
});

describe('application grant TTL settings', () => {
  it('sets, updates and clears the SPA grant TTL across page reloads', async () => {
    const { id } = await createApp(ApplicationType.SPA);

    try {
      await openSettings(id);
      await expectGrantInput('');
      await expect(page).not.toMatchElement(notice);

      await expect(page).toFill(grantTtl, '30');
      await expect(page).toMatchElement(notice, { text: 'For single-page applications' });
      await expect(saveSettings(id)).resolves.toMatchObject({
        customClientMetadata: { grantTtlInDays: 30 },
      });

      await page.reload();
      await expectGrantInput('30');
      await expect(page).toFill(grantTtl, '7');
      await expect(page).toMatchElement(notice, {
        text: 'Refresh tokens cannot be used after the grant expires',
      });
      await expect(saveSettings(id)).resolves.toMatchObject({
        customClientMetadata: { grantTtlInDays: 7 },
      });

      await page.reload();
      await expectGrantInput('7');
      await expect(page).toFill(grantTtl, '');
      await expect(page).not.toMatchElement(notice);
      await expect(saveSettings(id)).resolves.not.toHaveProperty(
        'customClientMetadata.grantTtlInDays'
      );

      await page.reload();
      await expectGrantInput('');
      await expect(page).not.toMatchElement(notice);
    } finally {
      await deleteApplication(id);
    }
  });

  it('shows the longer grant notice when rotation is off on a device flow app', async () => {
    const { id } = await createApp(ApplicationType.Native, true);

    try {
      await openSettings(id);
      await expect(page).toMatchElement(dcls('deviceFlowBanner'), { visible: true });

      await expect(page).toFill(grantTtl, '30');
      await expect(page).not.toMatchElement(notice);
      await expect(page).toClick(
        'label:has(input[name="customClientMetadata.rotateRefreshToken"])'
      );
      await expect(page).toMatchElement(notice, { text: 'With refresh token rotation disabled' });
      await expect(saveSettings(id)).resolves.toMatchObject({
        customClientMetadata: { grantTtlInDays: 30, rotateRefreshToken: false },
      });

      await page.reload();
      await expectGrantInput('30');
      await expect(page).toMatchElement(notice, { text: 'With refresh token rotation disabled' });
    } finally {
      await deleteApplication(id);
    }
  });
});
