import { screen } from '@testing-library/react';
import { HTTPError } from 'ky';

import renderWithPageContext from '@/__mocks__/RenderWithPageContext';
import { getSelectableAccount } from '@/apis/experience/interaction';

import SelectAccount from './SelectAccount';

jest.mock('@/apis/experience/interaction', () => ({
  getSelectableAccount: jest.fn(),
  selectAccount: jest.fn(),
}));

jest.mock('@/shared/components/LoadingLayer', () => ({
  __esModule: true,
  default: () => <span data-testid="select-account-loading" />,
}));

const createHttpError = (code: string, status: number) =>
  new HTTPError(
    { status, statusText: code, json: async () => ({ code, message: code }) } as Response,
    {} as Request,
    {} as ConstructorParameters<typeof HTTPError>[2]
  );

describe('SelectAccount', () => {
  it.each([
    ['session.not_found', 400, 'error.invalid_session'],
    ['session.interaction_not_found', 404, 'error.invalid_session'],
    ['guard.invalid_input', 500, 'error.something_went_wrong'],
  ] as const)(
    'leaves the loading screen when loading the account returns %s',
    async (code, status, message) => {
      jest.mocked(getSelectableAccount).mockRejectedValueOnce(createHttpError(code, status));

      renderWithPageContext(<SelectAccount />, {
        future: { v7_relativeSplatPath: true, v7_startTransition: true },
      });

      expect(await screen.findByText(message)).toBeTruthy();
      expect(screen.queryByTestId('select-account-loading')).toBeNull();
    }
  );
});
