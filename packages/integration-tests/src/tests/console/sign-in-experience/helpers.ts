import {
  AgreeToTermsPolicy,
  ConnectorType,
  createDefaultSignInExperience,
  defaultTenantId,
} from '@logto/schemas';
import { type Page } from 'puppeteer';

import { getAdminConsoleConfig, updateAdminConsoleConfig } from '#src/api/logto-config.js';
import { updateSignInExperience } from '#src/api/sign-in-experience.js';
import { logtoConsoleUrl as logtoConsoleUrlString } from '#src/constants.js';
import {
  clearConnectorsByTypes,
  setEmailConnector,
  setSmsConnector,
  setSocialConnector,
} from '#src/helpers/connector.js';
import { defaultSignInExperienceSettings } from '#src/helpers/sign-in-experience.js';
import {
  expectToClickNavTab,
  expectToSaveChanges,
  expectConfirmModalAndAct,
  goToAdminConsole,
  waitForToast,
} from '#src/ui-helpers/index.js';
import { selectDropdownMenuItem } from '#src/ui-helpers/select-dropdown-menu-item.js';
import { appendPathname, expectNavigation } from '#src/utils.js';

const logtoConsoleUrl = new URL(logtoConsoleUrlString);
const defaultOssSignInExperience = createDefaultSignInExperience(defaultTenantId, false);
const managedConnectorTypes = [ConnectorType.Email, ConnectorType.Sms, ConnectorType.Social];

const resetConsoleSignInExperience = async () =>
  updateSignInExperience({
    ...defaultSignInExperienceSettings,
    color: defaultOssSignInExperience.color,
    branding: defaultOssSignInExperience.branding,
    hideLogtoBranding: false,
    languageInfo: defaultOssSignInExperience.languageInfo,
    termsOfUseUrl: null,
    privacyPolicyUrl: null,
    agreeToTermsPolicy: AgreeToTermsPolicy.Automatic,
    customCss: null,
    customContent: {},
  });

export const waitForFormCard = async (page: Page, title: string) => {
  await expect(page).toMatchElement('div[class$=tabContent] div[class$=card] div[class$=title]', {
    text: title,
  });
};

type NavigateToSignInExperienceOptions = {
  showGuide?: boolean;
  tab?: 'Sign-up and sign-in';
};

export const navigateToSignInExperience = async ({
  showGuide = false,
  tab,
}: NavigateToSignInExperienceOptions = {}) => {
  await expectNavigation(
    page.goto(appendPathname('/console/sign-in-experience', logtoConsoleUrl).href)
  );

  await expect(page).toMatchElement(
    'div[class$=main] div[class$=container] div[class$=cardTitle] div[class$=titleEllipsis]',
    {
      text: 'Sign-in & account',
    }
  );

  // Land on branding tab by default
  expect(page.url()).toBe(new URL('console/sign-in-experience/branding', logtoConsoleUrl).href);

  if (showGuide) {
    return;
  }

  await waitForFormCard(page, 'BRANDING AREA');
  await waitForFormCard(page, 'Custom CSS');

  if (tab === 'Sign-up and sign-in') {
    await expectToClickNavTab(page, 'Sign-up and sign-in');
    await waitForFormCard(page, 'SIGN UP');
    await waitForFormCard(page, 'SIGN IN');
    await waitForFormCard(page, 'SOCIAL SIGN-IN');
  }
};

type SetupSignInExperienceSuiteOptions = NavigateToSignInExperienceOptions & {
  withConnectors?: boolean;
};

// Reset tenant-wide sign-in experience state, connectors, and guide flag via API so suites do not
// depend on execution order or inherit dirty state from earlier failures.
export const setupSignInExperienceSuite = ({
  showGuide = false,
  withConnectors = false,
  tab,
}: SetupSignInExperienceSuiteOptions = {}) => {
  // eslint-disable-next-line @silverhand/fp/no-let -- Share the original flag between Jest hooks.
  let originalCustomized: boolean | undefined;

  beforeAll(async () => {
    const { signInExperienceCustomized } = await getAdminConsoleConfig();
    // eslint-disable-next-line @silverhand/fp/no-mutation -- Capture the flag before any setup can change it.
    originalCustomized = signInExperienceCustomized;

    await resetConsoleSignInExperience();
    await clearConnectorsByTypes(managedConnectorTypes);

    if (withConnectors) {
      await Promise.all([setEmailConnector(), setSmsConnector(), setSocialConnector()]);
    }

    await updateAdminConsoleConfig({ signInExperienceCustomized: !showGuide });
    await goToAdminConsole();
    await navigateToSignInExperience({ showGuide, tab });
  });

  afterAll(async () => {
    await resetConsoleSignInExperience();
    await clearConnectorsByTypes(managedConnectorTypes);

    if (originalCustomized !== undefined) {
      await updateAdminConsoleConfig({ signInExperienceCustomized: originalCustomized });
    }
  });
};

type ExpectToSelectColorOptions = {
  field: string;
  color: string;
};

export const expectToSelectColor = async (
  page: Page,
  { field, color }: ExpectToSelectColorOptions
) => {
  const colorField = await expect(page).toMatchElement(
    'div[class$=field]:has(div[class$=headline] div[class$=title])',
    {
      text: field,
    }
  );

  await expect(colorField).toClick('div[role=button]');

  await expect(page).toFill('input[id=hex][class=rcp-field-input]', color);

  // Close the color input
  await page.keyboard.press('Escape');
};

type ExpectToSaveSignInExperienceOptions = {
  needToConfirmChanges?: boolean;
};

export const expectToSaveSignInExperience = async (
  page: Page,
  options?: ExpectToSaveSignInExperienceOptions
) => {
  const { needToConfirmChanges = false } = options ?? {};

  await expectToSaveChanges(page);

  if (needToConfirmChanges) {
    // Confirm changes
    await expectConfirmModalAndAct(page, {
      title: 'Reminder',
      actionText: 'Confirm',
    });
  }

  await waitForToast(page, {
    text: 'Saved',
  });
};

export const expectToSelectPreviewLanguage = async (page: Page, language: string) => {
  // Click on the language selector
  await expect(page).toClick('div[class$=preview] div[class*=select][class*=language]');

  await selectDropdownMenuItem(page, 'div[role=menuitem]', language);
};
