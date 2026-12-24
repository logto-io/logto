import { expectToClickNavTab } from '#src/ui-helpers/index.js';

import { setupSignInExperienceSuite, waitForFormCard } from '../helpers.js';

await page.setViewport({ width: 1920, height: 1080 });

describe('sign-in experience(sad path): sign-up and sign-in', () => {
  setupSignInExperienceSuite();

  it('navigate to sign-up and sign-in tab', async () => {
    await expectToClickNavTab(page, 'Sign-up and sign-in');

    await waitForFormCard(page, 'SIGN UP');
    await waitForFormCard(page, 'SIGN IN');
    await waitForFormCard(page, 'SOCIAL SIGN-IN');
  });
});
