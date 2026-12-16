import { ConnectorType } from '@logto/connector-kit';
import { Connectors } from '@logto/schemas';
import { assert } from '@silverhand/essentials';
import { type HTTPResponse } from 'puppeteer';

import { emailSyncConnectors } from '#src/__mocks__/connectors-mock.js';
import { deleteConnectorById, getConnector, postConnector } from '#src/api/connector.js';
import { logtoConsoleUrl as logtoConsoleUrlString } from '#src/constants.js';
import {
  expectToClickDetailsPageOption,
  expectUnsavedChangesAlert,
  goToAdminConsole,
  expectToSaveChanges,
  waitForToast,
  expectModalWithTitle,
} from '#src/ui-helpers/index.js';
import { expectNavigation, appendPathname } from '#src/utils.js';

import {
  expectToConfirmConnectorDeletion,
  expectToSelectConnector,
  waitForConnectorCreationGuide,
} from './helpers.js';
import {
  socialConnectorTestCases,
  type SocialConnectorCase,
} from './social-connector-test-cases.js';

await page.setViewport({ width: 1920, height: 1080 });

const expectEmailSwitch = async (checked: boolean) => {
  const field = await expect(page).toMatchElement('form div[class$=field]', {
    text: 'Disable Email Sync',
  });
  expect(await field.$eval('input[type=checkbox]', (input) => input.matches(':checked'))).toBe(
    checked
  );
  expect(await field.evaluate((element) => element.textContent.includes('Email sync is on.'))).toBe(
    !checked
  );
  return field;
};

const expectConfigWrite = async (method: 'POST' | 'PATCH', save: () => Promise<void>) => {
  const [response] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.request().method() === method &&
        /^\/api\/connectors(?:\/[^/]+)?$/.test(new URL(response.url()).pathname)
    ),
    save(),
  ]);
  expect(response.status()).toBe(200);
  return response;
};

const readSavedConfigRequest = async (response: HTTPResponse): Promise<unknown> => {
  await waitForToast(page, { text: 'Saved' });
  const data = await response.request().fetchPostData();
  assert(data, new Error('Missing connector request body'));
  return JSON.parse(data);
};

describe('social connectors', () => {
  const logtoConsoleUrl = new URL(logtoConsoleUrlString);

  beforeAll(async () => {
    await goToAdminConsole();
  });

  it('navigate to social connector page', async () => {
    await expectNavigation(
      page.goto(appendPathname('/console/connectors/social', logtoConsoleUrl).href)
    );

    await expect(page).toMatchElement(
      'div[class$=main] div[class$=headline] div[class$=titleEllipsis]',
      {
        text: 'Connectors',
      }
    );

    await expect(page).toMatchElement('nav div[class$=item] div[class$=selected] a', {
      text: 'Social connectors',
    });

    expect(page.url()).toBe(new URL(`console/connectors/social`, logtoConsoleUrl).href);
  });

  it('can open create connector modal from table placeholder', async () => {
    await expect(page).toClick('table div[class$=placeholder] button span', {
      text: 'Add Social Connector',
    });

    await expectModalWithTitle(page, 'Add Social Connector');

    // Close modal
    await page.keyboard.press('Escape');
  });

  it.each(socialConnectorTestCases)(
    'can create and modify a(n) $factoryId social connector',
    async ({
      groupFactoryId,
      factoryId,
      name,
      initialFormData,
      updateFormData,
      errorFormData,
      standardBasicFormData,
    }: SocialConnectorCase) => {
      await expect(page).toClick('div[class$=headline] button[class$=withIcon] span', {
        text: 'Add Social Connector',
      });

      await expectToSelectConnector(page, {
        groupFactoryId,
        factoryId,
        connectorType: ConnectorType.Social,
      });

      await waitForConnectorCreationGuide(page, name);

      // Save with empty form
      await expect(page).toClick(
        '.ReactModalPortal form div[class$=footer] button[type=submit] span',
        {
          text: 'Save and Done',
        }
      );

      // Display error input
      await page.waitForSelector('form div[class$=field] div[class$=error]');

      await expect(page).toFillForm('.ReactModalPortal form', {
        ...standardBasicFormData,
        ...initialFormData,
      });

      await expect(page).toClick(
        '.ReactModalPortal form div[class$=footer] button[type=submit] span',
        {
          text: 'Save and Done',
        }
      );

      await waitForToast(page, { text: 'Saved' });

      await expect(page).toMatchElement('div[class$=header] div[class$=name] span', {
        text: name,
      });

      // Fill incorrect form
      await expect(page).toFillForm('form', errorFormData);

      await expectToSaveChanges(page);

      await page.waitForSelector('form div[class$=field] div[class$=error]');

      // Update form
      await expect(page).toFillForm('form', updateFormData);

      await expectUnsavedChangesAlert(page);

      await expectToSaveChanges(page);

      await waitForToast(page, { text: 'Saved' });

      // Delete connector
      await expectToClickDetailsPageOption(page, 'Delete');

      await expectToConfirmConnectorDeletion(
        page,
        new URL(`console/connectors/social`, logtoConsoleUrl).href
      );
    }
  );

  // Social SAML is intentionally hidden from the creation picker. Its saved configs remain editable.
  describe.each(emailSyncConnectors.filter(({ connectorId }) => connectorId !== 'saml'))(
    '$connectorId email sync',
    ({ connectorId, config, metadata }) => {
      it.each([true, false])('saves disableEmailSync=%s', async (disableEmailSync) => {
        await page.goto(new URL('/console/connectors/social', logtoConsoleUrl).href);
        await expect(page).toClick('div[class$=headline] button[class$=withIcon] span', {
          text: 'Add Social Connector',
        });
        await page.waitForSelector(`.ReactModalPortal input[name=group][value="${connectorId}"]`, {
          timeout: 5000,
        });
        await expectToSelectConnector(page, {
          factoryId: connectorId,
          connectorType: ConnectorType.Social,
        });
        const field = await expectEmailSwitch(true);
        if (!disableEmailSync) {
          await expect(field).toClick('label');
          await expectEmailSwitch(false);
        }
        await expect(page).toFillForm('.ReactModalPortal form', {
          ...(metadata && { name: metadata.name.en, target: metadata.target }),
          ...Object.fromEntries(
            Object.entries(config).map(([key, value]) => [`formConfig.${key}`, value])
          ),
        });

        const response = await expectConfigWrite('POST', async () => {
          await expect(page).toClick('.ReactModalPortal form button[type=submit]', {
            text: 'Save and Done',
          });
        });
        const { id } = Connectors.guard.pick({ id: true }).parse(await response.json());
        try {
          expect(await readSavedConfigRequest(response)).toMatchObject({
            connectorId,
            config: { disableEmailSync },
          });
          expect(await getConnector(id)).toMatchObject({ config: { disableEmailSync } });
          await page.reload();
          const saved = await expectEmailSwitch(disableEmailSync);
          if (disableEmailSync && connectorId === 'amazon-universal') {
            await expect(saved).toClick('label');
            const patch = await expectConfigWrite('PATCH', async () => expectToSaveChanges(page));
            expect(await readSavedConfigRequest(patch)).toMatchObject({
              config: { disableEmailSync: false },
            });
            expect(await getConnector(id)).toMatchObject({
              config: { disableEmailSync: false },
            });
            await page.reload();
            await expectEmailSwitch(false);
          }
        } finally {
          await deleteConnectorById(id);
        }
      });
    }
  );

  it.each([true, false])('loads a saved social SAML choice of %s', async (disableEmailSync) => {
    const saml = emailSyncConnectors.find(({ connectorId }) => connectorId === 'saml');
    assert(saml, new Error('Missing SAML fixture'));
    const { id } = await postConnector({
      ...saml,
      config: { ...saml.config, disableEmailSync },
    });
    try {
      await page.goto(new URL(`/console/connectors/social/${id}`, logtoConsoleUrl).href);
      await expectEmailSwitch(disableEmailSync);
    } finally {
      await deleteConnectorById(id);
    }
  });

  it('leaves the choice absent when completing an API draft', async () => {
    const { id } = await postConnector({ connectorId: 'amazon-universal' });
    try {
      await page.goto(new URL(`/console/connectors/social/${id}`, logtoConsoleUrl).href);
      await expectEmailSwitch(false);
      await expect(page).toFillForm('form', {
        'formConfig.clientId': 'client-id',
        'formConfig.clientSecret': 'client-secret',
      });
      const patch = await expectConfigWrite('PATCH', async () => expectToSaveChanges(page));
      for (const result of [await readSavedConfigRequest(patch), await getConnector(id)]) {
        expect(result).toMatchObject({
          config: { clientId: 'client-id', clientSecret: 'client-secret' },
        });
        expect(result).not.toHaveProperty('config.disableEmailSync');
      }
      await page.reload();
      await expectEmailSwitch(false);
    } finally {
      await deleteConnectorById(id);
    }
  });
});
