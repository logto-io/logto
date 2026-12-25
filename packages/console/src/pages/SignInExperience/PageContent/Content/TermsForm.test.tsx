import resources from '@logto/phrases';
import { AgreeToTermsPolicy } from '@logto/schemas';
import { fireEvent, render, renderHook, screen } from '@testing-library/react';
import i18next from 'i18next';
import { FormProvider, useForm } from 'react-hook-form';
import { MemoryRouter } from 'react-router-dom';

import TermsForm from './TermsForm';

jest.mock('@/scss/modal.module.scss', () => ({}));
jest.mock('@/consts', () => ({ termsAndPrivacy: '/terms-and-privacy' }));
jest.mock('@/components/FeatureTag', () => ({ __esModule: true, default: () => null }));
jest.mock('@/consts/env', () => ({ isDevFeaturesEnabled: true }));

it('opts in to localized terms without changing language detection', () => {
  i18next.addResourceBundle('en', 'translation', resources.en.translation, true);
  const languageInfo = {
    autoDetect: true,
    fallbackLanguage: 'en',
    appendUiLocalesToTermsUrls: false,
  };
  const { result } = renderHook(() => {
    const form = useForm({
      defaultValues: {
        languageInfo,
        termsOfUseUrl: null,
        privacyPolicyUrl: null,
        agreeToTermsPolicy: AgreeToTermsPolicy.Automatic,
      },
    });
    return { form, isDirty: form.formState.isDirty };
  });
  render(
    <MemoryRouter>
      <FormProvider {...result.current.form}>
        <TermsForm />
      </FormProvider>
    </MemoryRouter>
  );

  const toggle = screen.getByRole('checkbox', { name: 'Append the UI language to URLs' });
  expect(screen.getByText('ui_locales').tagName).toBe('CODE');
  expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toContain(
    'https://docs.logto.io/terms-and-privacy#localized-terms-and-privacy'
  );
  expect(toggle).toHaveProperty('checked', false);
  expect(result.current.isDirty).toBe(false);
  fireEvent.click(toggle);
  expect(result.current.isDirty).toBe(true);
  expect(result.current.form.getValues('languageInfo')).toEqual({
    ...languageInfo,
    appendUiLocalesToTermsUrls: true,
  });
  fireEvent.click(toggle);
  expect(result.current.isDirty).toBe(false);
});
