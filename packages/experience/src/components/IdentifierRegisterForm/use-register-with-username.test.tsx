import { SignInIdentifier, experience } from '@logto/schemas';
import { assert } from '@silverhand/essentials';
import { act, fireEvent, waitFor } from '@testing-library/react';
import { Route, Routes, useLocation } from 'react-router-dom';

import ConfirmModalProvider from '@/Providers/ConfirmModalProvider';
import SingleSignOnFormModeContextProvider from '@/Providers/SingleSignOnFormModeContextProvider';
import UserInteractionContextProvider from '@/Providers/UserInteractionContextProvider';
import renderWithPageContext from '@/__mocks__/RenderWithPageContext';
import SettingsProvider from '@/__mocks__/RenderWithPageContext/SettingsProvider';

import IdentifierRegisterForm from '.';

jest.mock('i18next', () => ({
  ...jest.requireActual('i18next'),
  language: 'en',
  t: (key: string) => key,
}));

jest.mock('@/apis/experience', () => ({
  registerWithUsername: jest.fn(async () => ({})),
}));

const PathnameProbe = () => <div data-testid="pathname">{useLocation().pathname}</div>;

const renderAt = (pathname: string) => {
  const form = <IdentifierRegisterForm signUpMethods={[SignInIdentifier.Username]} />;

  return renderWithPageContext(
    <SettingsProvider>
      <ConfirmModalProvider>
        <UserInteractionContextProvider>
          <SingleSignOnFormModeContextProvider>
            <Routes>
              <Route path={experience.routes.register}>
                <Route index element={form} />
                <Route path="password" element={<div>register-password</div>} />
              </Route>
              <Route path={experience.routes.identifierRegister} element={form} />
              <Route path="*" element={<div>not-found</div>} />
            </Routes>
            <PathnameProbe />
          </SingleSignOnFormModeContextProvider>
        </UserInteractionContextProvider>
      </ConfirmModalProvider>
    </SettingsProvider>,
    { initialEntries: [pathname] }
  );
};

describe('username registration with a required password', () => {
  test.each([experience.routes.register, experience.routes.identifierRegister])(
    'navigates from /%s to the register password page',
    async (route) => {
      const { container, getByTestId, getByText } = renderAt(`/${route}`);
      const usernameInput = container.querySelector('input[name=identifier]');

      assert(usernameInput, new Error('username input not found'));

      act(() => {
        fireEvent.change(usernameInput, { target: { value: 'username' } });
        fireEvent.click(getByText('description.agree_with_terms'));
      });

      act(() => {
        fireEvent.submit(getByText('action.create_account'));
      });

      await waitFor(() => {
        expect(getByTestId('pathname').textContent).toBe(`/${experience.routes.register}/password`);
      });
    }
  );
});
