import { fireEvent } from '@testing-library/react';

import renderWithPageContext from '@/__mocks__/RenderWithPageContext';
import SettingsProvider from '@/__mocks__/RenderWithPageContext/SettingsProvider';
import { mockSignInExperienceSettings } from '@/__mocks__/logto';

import TermsAndPrivacy from '.';

const renderWithTerms = () =>
  renderWithPageContext(
    <SettingsProvider>
      <TermsAndPrivacy />
    </SettingsProvider>
  );

describe('TermsAndPrivacy Container', () => {
  it('render with empty TermsAndPrivacy settings', () => {
    const { queryByText } = renderWithPageContext(<TermsAndPrivacy />);
    expect(queryByText('description.agree_with_terms')).toBeNull();
  });

  it.each([
    [undefined, 'https://example.com/terms', 'https://example.com/privacy'],
    [false, 'https://example.com/terms', 'https://example.com/privacy'],
    [true, 'https://example.com/terms?ui_locales=en', 'https://example.com/privacy?ui_locales=en'],
  ] as const)(
    'renders both links with appendUiLocalesToTermsUrls=%p',
    (enabled, terms, privacy) => {
      const { getByRole } = renderWithPageContext(
        <SettingsProvider
          settings={{
            ...mockSignInExperienceSettings,
            languageInfo: {
              autoDetect: true,
              fallbackLanguage: 'fr',
              appendUiLocalesToTermsUrls: enabled,
            },
            termsOfUseUrl: 'https://example.com/terms',
            privacyPolicyUrl: 'https://example.com/privacy',
          }}
        >
          <TermsAndPrivacy />
        </SettingsProvider>
      );
      expect(getByRole('link', { name: 'description.terms_of_use' }).getAttribute('href')).toBe(
        terms
      );
      expect(getByRole('link', { name: 'description.privacy_policy' }).getAttribute('href')).toBe(
        privacy
      );
    }
  );

  it.each(['description.terms_of_use', 'description.privacy_policy'])(
    'allows opening %s without changing agreement',
    (name) => {
      const { getByRole } = renderWithTerms();
      const link = getByRole('link', { name });
      const checkbox = getByRole('checkbox');

      expect(fireEvent.keyDown(link, { key: 'Enter' })).toBe(true);
      expect(checkbox).toHaveProperty('checked', false);
      expect(fireEvent.click(link)).toBe(true);
      expect(checkbox).toHaveProperty('checked', false);

      fireEvent.click(checkbox);
      expect(fireEvent.keyDown(link, { key: 'Escape' })).toBe(true);
      expect(checkbox).toHaveProperty('checked', true);
      fireEvent.click(link);
      expect(checkbox).toHaveProperty('checked', true);
    }
  );

  it('exposes one labeled checkbox with keyboard and label controls', () => {
    const { getByRole, queryByRole, getByText } = renderWithTerms();
    const checkbox = getByRole('checkbox', { name: /description.agree_with_terms/ });
    expect(queryByRole('radio')).toBeNull();

    fireEvent.keyDown(checkbox, { key: 'Enter' });
    expect(checkbox).toHaveProperty('checked', true);
    fireEvent.keyDown(checkbox, { key: ' ' });
    expect(checkbox).toHaveProperty('checked', false);
    fireEvent.click(getByText(/description.agree_with_terms/));
    expect(checkbox).toHaveProperty('checked', true);
    fireEvent.keyDown(checkbox, { key: 'Escape' });
    expect(checkbox).toHaveProperty('checked', false);
  });
});
