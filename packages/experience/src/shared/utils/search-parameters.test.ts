import { ssrPlaceholder } from '@logto/schemas';

import {
  handleSearchParametersData,
  removeSearchParameters,
  searchKeys,
} from './search-parameters';

const setLogtoSsr = (value: typeof logtoSsr) => {
  // eslint-disable-next-line @silverhand/fp/no-mutation -- tests stage the SSR global
  window.logtoSsr = value;
};

/** Only the flow parameters `handleSearchParametersData` reads from the payload. */
const ssrWithParameters = (parameters: {
  appId?: string;
  organizationId?: string;
  uiLocales?: string;
}) => ({ signInExperience: parameters }) as unknown as typeof logtoSsr;

const load = (url: string, ssr: typeof logtoSsr) => {
  window.history.pushState(window.history.state, '', url);
  setLogtoSsr(ssr);
  handleSearchParametersData();
};

const readStored = () => ({
  uiLocales: sessionStorage.getItem(searchKeys.uiLocales),
  organizationId: sessionStorage.getItem(searchKeys.organizationId),
});

describe('search parameters utils', () => {
  afterEach(() => {
    window.history.replaceState(window.history.state, '', '/');
  });

  it('removes selected search parameters and preserves the rest', () => {
    window.history.pushState(
      window.history.state,
      '',
      '/reset-password?one_time_token=token&login_hint=foo%40logto.io&foo=bar#section'
    );

    removeSearchParameters(['one_time_token', 'login_hint']);

    expect(window.location.pathname).toBe('/reset-password');
    expect(window.location.search).toBe('?foo=bar');
    expect(window.location.hash).toBe('#section');
  });

  it('stores confirm_redirect_policy and clears it when a later load does not pass it', () => {
    window.history.pushState(
      window.history.state,
      '',
      '/sign-in?app_id=foo&confirm_redirect_policy=password'
    );
    handleSearchParametersData();

    expect(sessionStorage.getItem('confirm_redirect_policy')).toBe('password');
    expect(window.location.search).toBe('?app_id=foo');

    window.history.pushState(window.history.state, '', '/sign-in?app_id=foo');
    handleSearchParametersData();

    expect(sessionStorage.getItem('confirm_redirect_policy')).toBeNull();
  });

  it.each(['/callback/github', '/callback/social/github'])(
    'keeps confirm_redirect_policy on a %s load',
    (pathname) => {
      sessionStorage.setItem('confirm_redirect_policy', 'password');
      window.history.pushState(window.history.state, '', `${pathname}?code=foo&state=bar`);
      handleSearchParametersData();

      expect(sessionStorage.getItem('confirm_redirect_policy')).toBe('password');
      expect(window.location.search).toBe('?code=foo&state=bar');
    }
  );
});

describe('flow parameters on later page loads', () => {
  const cimdClientId = 'https://client.example.com/client-metadata.json';

  beforeEach(() => {
    load(
      '/sign-in?app_id=foo&ui_locales=de&organization_id=org',
      ssrWithParameters({ appId: 'foo', uiLocales: 'de', organizationId: 'org' })
    );
  });

  afterEach(() => {
    window.history.replaceState(window.history.state, '', '/');
    setLogtoSsr(ssrPlaceholder);
    sessionStorage.clear();
  });

  it('keeps them on reload', () => {
    load(
      '/register?app_id=foo',
      ssrWithParameters({ appId: 'foo', uiLocales: 'de', organizationId: 'org' })
    );

    expect(readStored()).toEqual({ uiLocales: 'de', organizationId: 'org' });
    expect(window.location.search).toBe('?app_id=foo');
  });

  it.each(['/callback/github', '/callback/social/github'])(
    'keeps them on a %s load',
    (pathname) => {
      load(`${pathname}?code=foo&state=bar`, ssrWithParameters({ appId: 'bar', uiLocales: 'fr' }));

      expect(readStored()).toEqual({ uiLocales: 'de', organizationId: 'org' });
    }
  );

  it('clears them when a new authorization does not pass them', () => {
    load('/sign-in?app_id=foo', ssrWithParameters({ appId: 'foo' }));

    expect(readStored()).toEqual({ uiLocales: null, organizationId: null });
  });

  it('keeps them on reload after another app started a flow in another tab', () => {
    load('/register?app_id=foo', ssrWithParameters({ appId: 'bar', uiLocales: 'fr' }));

    expect(readStored()).toEqual({ uiLocales: 'de', organizationId: 'org' });
  });

  it('follows the payload without an app ID for a CIMD client', () => {
    load(`/sign-in?app_id=${encodeURIComponent(cimdClientId)}`, ssrWithParameters({}));

    expect(readStored()).toEqual({ uiLocales: null, organizationId: null });
  });

  it('clears them when the page has no SSR data', () => {
    load('/sign-in?app_id=foo', ssrPlaceholder);

    expect(readStored()).toEqual({ uiLocales: null, organizationId: null });
  });
});
