import { CaptchaType } from '@logto/schemas';
import { fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import PageContextProvider from '@/Providers/PageContextProvider';
import { mockSignInExperienceSettings } from '@/__mocks__/logto';
import CaptchaBox from '@/containers/CaptchaBox';

import CaptchaContextProvider from '.';
import CaptchaContext from './CaptchaContext';

const destroy = jest.fn();
const invisible = jest.fn(() => ({
  execute: async () => ({ success: true, token: 'fresh' }),
  destroy,
}));

jest.mock('./cap', () => ({}));
jest.mock('@webdecoy/fcaptcha-client', () => ({ invisible }));

it('only runs FCaptcha while CaptchaBox is mounted', async () => {
  const submit = jest.fn();
  const experienceSettings = {
    ...mockSignInExperienceSettings,
    captchaPolicy: { enabled: true },
    captchaConfig: {
      type: CaptchaType.FCaptcha,
      siteKey: 'logto',
      endpoint: 'https://captcha.example.com',
    },
  };
  const page = (showCaptcha: boolean) => (
    <MemoryRouter>
      <PageContextProvider preset={{ experienceSettings }}>
        <CaptchaContextProvider>
          {showCaptcha && <CaptchaBox />}
          <CaptchaContext.Consumer>
            {({ executeCaptcha }) => (
              <button type="button" onClick={async () => submit(await executeCaptcha())}>
                Submit
              </button>
            )}
          </CaptchaContext.Consumer>
        </CaptchaContextProvider>
      </PageContextProvider>
    </MemoryRouter>
  );
  const { getByRole, rerender } = render(page(false));
  fireEvent.click(getByRole('button'));
  await waitFor(() => {
    expect(submit).toHaveBeenNthCalledWith(1, undefined);
  });
  expect(invisible).not.toHaveBeenCalled();

  rerender(page(true));
  fireEvent.click(getByRole('button'));
  await waitFor(() => {
    expect(submit).toHaveBeenNthCalledWith(2, 'fresh');
  });

  rerender(page(false));
  expect(destroy).toHaveBeenCalledTimes(1);
  fireEvent.click(getByRole('button'));
  await waitFor(() => {
    expect(submit).toHaveBeenNthCalledWith(3, undefined);
  });
  expect(invisible).toHaveBeenCalledTimes(1);
});
