import renderWithPageContext, {
  mockSignInExperienceSettings,
} from '@ac/__mocks__/RenderWithPageContext';

import PageFooter from '.';

it.each([true, false])(
  'uses the Account Center language only for terms links when enabled (%s)',
  (enabled) => {
    const termsOfUseUrl = 'https://example.com/terms';
    const privacyPolicyUrl = 'https://example.com/privacy';
    const supportWebsiteUrl = 'https://example.com/support';
    const { getByRole } = renderWithPageContext(
      <PageFooter />,
      {},
      {
        pageContext: {
          experienceSettings: {
            ...mockSignInExperienceSettings,
            languageInfo: { autoDetect: true, fallbackLanguage: 'fr' },
            appendUiLocalesToTermsUrls: enabled,
            termsOfUseUrl,
            privacyPolicyUrl,
            supportWebsiteUrl,
          },
        },
      }
    );

    const suffix = enabled ? '?ui_locales=en' : '';
    expect(getByRole('link', { name: 'description.terms_of_use' }).getAttribute('href')).toBe(
      termsOfUseUrl + suffix
    );
    expect(getByRole('link', { name: 'description.privacy_policy' }).getAttribute('href')).toBe(
      privacyPolicyUrl + suffix
    );
    expect(getByRole('link', { name: 'account_center.page.support' }).getAttribute('href')).toBe(
      supportWebsiteUrl
    );
  }
);
