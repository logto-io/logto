import { UserScope } from '@logto/core-kit';
import { AgreeToTermsPolicy, consentInfoResponseGuard } from '@logto/schemas';

import { updateSignInExperience } from '#src/api/sign-in-experience.js';
import { logtoUrl } from '#src/constants.js';
import { setUsernamePasswordOnly } from '#src/helpers/sign-in-experience.js';
import {
  buildAuthorizationUrl,
  createIncrementalOrgConsentFixture,
  extractScopeNames,
} from '#src/tests/api/interaction/consent/incremental-org-consent.helpers.js';
import ExpectExperience from '#src/ui-helpers/expect-experience.js';
import { devFeatureTest, randomString } from '#src/utils.js';

devFeatureTest.describe('incremental consent in two tabs', () => {
  beforeAll(async () => {
    await setUsernamePasswordOnly();
    await updateSignInExperience({
      termsOfUseUrl: null,
      privacyPolicyUrl: null,
      agreeToTermsPolicy: AgreeToTermsPolicy.Automatic,
    });
  });

  it('saves only the scopes shown in the tab that submitted consent', async () => {
    const fixture = await createIncrementalOrgConsentFixture('TaskBoard');
    const { user, username, password, app, resource1, scope1Read, scope1Write, organizationApi } =
      fixture;
    const context = await browser.createBrowserContext();

    try {
      const engineering = await organizationApi.create({ name: `Engineering:${randomString()}` });
      await organizationApi.addUsers(engineering.id, [user.id]);
      const authorizationUrl = (scopes: string[]) =>
        buildAuthorizationUrl(app.id, {
          scopes: [UserScope.Organizations, ...scopes],
          resources: [resource1.indicator],
          organizationId: engineering.id,
        });

      const older = new ExpectExperience(await context.newPage());
      await older.startWith(authorizationUrl([scope1Read.name]));
      await older.toFillForm(
        { identifier: username, password },
        { submit: true, shouldNavigate: false }
      );
      await older.waitToBeAt('consent');
      await older.toMatchElement('li', { text: scope1Read.name });

      // Both tabs share the app's interaction cookie. The newer request also asks for write.
      const newer = new ExpectExperience(await context.newPage());
      await newer.toStart(authorizationUrl([scope1Read.name, scope1Write.name]));
      await newer.toMatchElement('li', { text: scope1Write.name });
      await older.page.bringToFront();
      expect(await older.page.content()).not.toContain(scope1Write.name);

      const [response] = await Promise.all([
        older.page.waitForResponse(
          (response) =>
            response.request().method() === 'GET' &&
            response.url() === `${logtoUrl}/api/interaction/consent`
        ),
        older.toClickButton('Authorize'),
      ]);
      const info = consentInfoResponseGuard.parse(await response.json());
      expect(info.organizationId).toBe(engineering.id);
      const [organization] = info.organizations ?? [];
      expect(extractScopeNames(organization?.consentedResourceScopes, resource1.indicator)).toEqual(
        [scope1Read.name]
      );
      expect(extractScopeNames(organization?.missingResourceScopes, resource1.indicator)).toEqual([
        scope1Write.name,
      ]);
    } finally {
      await Promise.all([context.close(), fixture.cleanUp()]);
    }
  });
});
