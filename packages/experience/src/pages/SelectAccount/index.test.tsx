import { type PublicUserInfo } from '@logto/schemas';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { HTTPError } from 'ky';
import { Helmet } from 'react-helmet';

import renderWithPageContext from '@/__mocks__/RenderWithPageContext';
import SettingsProvider from '@/__mocks__/RenderWithPageContext/SettingsProvider';
import { getSelectableAccount, selectAccount } from '@/apis/experience/interaction';

import SelectAccount from '.';

const redirectTo = jest.fn();

jest.mock('@/apis/experience/interaction', () => ({
  getSelectableAccount: jest.fn(),
  selectAccount: jest.fn(),
}));

jest.mock('@/hooks/use-global-redirect-to', () => ({
  __esModule: true,
  default: () => redirectTo,
}));

jest.mock('@/shared/components/LoadingLayer', () => ({
  __esModule: true,
  default: () => <span data-testid="select-account-loading" />,
}));

const mockedGetSelectableAccount = jest.mocked(getSelectableAccount);
const mockedSelectAccount = jest.mocked(selectAccount);

const mockUser: PublicUserInfo = {
  id: 'user_id',
  username: 'alice',
  primaryEmail: 'alice@example.com',
  primaryPhone: null,
  name: 'Alice Chen',
  avatar: null,
};

const createHttpError = (code: string, status: number) =>
  new HTTPError(
    { status, statusText: code, json: async () => ({ code, message: code }) } as Response,
    {} as Request,
    {} as ConstructorParameters<typeof HTTPError>[2]
  );

const renderSelectAccount = () =>
  renderWithPageContext(
    <SettingsProvider>
      <SelectAccount />
    </SettingsProvider>,
    {
      future: { v7_relativeSplatPath: true, v7_startTransition: true },
    }
  );

describe('SelectAccount', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders the title, tab title, user profile, primary button, secondary link, and helper text', async () => {
    mockedGetSelectableAccount.mockResolvedValueOnce(mockUser);

    renderSelectAccount();

    expect(await screen.findByText('description.select_account')).toBeTruthy();
    expect(screen.getByText('Alice Chen')).toBeTruthy();
    expect(screen.getByText('alice@example.com')).toBeTruthy();
    expect(screen.getByText('action.continue_as').closest('button')).not.toBeNull();
    const switchLink = screen.getByText('action.sign_in_with_another_account');
    expect(switchLink.tagName).toBe('A');
    expect(switchLink.getAttribute('role')).toBe('button');
    expect(switchLink.tabIndex).toBe(0);
    expect(screen.getByText('description.select_account_description')).toBeTruthy();

    await waitFor(() => {
      expect(Helmet.peek().title).toBe('description.select_account');
    });
  });

  it.each([
    ['current', 'action.continue_as'],
    ['another', 'action.sign_in_with_another_account'],
  ] as const)('submits %s choice and redirects', async (choice, actionTitle) => {
    mockedGetSelectableAccount.mockResolvedValueOnce(mockUser);
    mockedSelectAccount.mockResolvedValueOnce({ redirectTo: '/oidc/auth/123' });

    renderSelectAccount();

    const trigger = await screen.findByText(actionTitle);
    fireEvent.click(trigger);

    await waitFor(() => {
      expect(mockedSelectAccount).toHaveBeenCalledWith(choice);
      expect(redirectTo).toHaveBeenCalledWith('/oidc/auth/123');
    });
  });

  it.each(['Enter', ' '] as const)(
    'submits another choice when pressing %s on the secondary link',
    async (key) => {
      mockedGetSelectableAccount.mockResolvedValueOnce(mockUser);
      mockedSelectAccount.mockResolvedValueOnce({ redirectTo: '/oidc/auth/123' });

      renderSelectAccount();

      const switchLink = await screen.findByText('action.sign_in_with_another_account');
      fireEvent.keyDown(switchLink, { key });

      await waitFor(() => {
        expect(mockedSelectAccount).toHaveBeenCalledWith('another');
        expect(redirectTo).toHaveBeenCalledWith('/oidc/auth/123');
      });
    }
  );

  it('re-enables actions when submitting the account selection fails', async () => {
    mockedGetSelectableAccount.mockResolvedValueOnce(mockUser);
    mockedSelectAccount.mockRejectedValueOnce(
      createHttpError('session.interaction_not_found', 404)
    );

    renderSelectAccount();

    const continueText = await screen.findByText('action.continue_as');
    const continueButton = continueText.closest('button');
    const switchLink = screen.getByText('action.sign_in_with_another_account');

    expect(continueButton).not.toBeNull();

    if (continueButton) {
      fireEvent.click(continueButton);
    }

    await waitFor(() => {
      expect(mockedSelectAccount).toHaveBeenCalledWith('current');
      expect(continueButton?.disabled).toBe(false);
      expect(switchLink.getAttribute('aria-disabled')).toBe('false');
    });
    expect(redirectTo).not.toHaveBeenCalled();
  });

  it.each([
    ['session.not_found', 400, 'error.invalid_session'],
    ['session.interaction_not_found', 404, 'error.invalid_session'],
    ['guard.invalid_input', 500, 'error.something_went_wrong'],
  ] as const)(
    'leaves the loading screen when loading the account returns %s',
    async (code, status, message) => {
      mockedGetSelectableAccount.mockRejectedValueOnce(createHttpError(code, status));

      renderSelectAccount();

      expect(await screen.findByText(message)).toBeTruthy();
      expect(screen.queryByTestId('select-account-loading')).toBeNull();
    }
  );
});
