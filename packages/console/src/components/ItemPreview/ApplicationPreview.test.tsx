import { ApplicationType, Theme } from '@logto/schemas';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import useTheme from '@/hooks/use-theme';
import { dynamicAppRow } from '@/types/applications';

import ApplicationPreview from './ApplicationPreview';

jest.mock('@/consts', () => jest.requireActual('@/consts/applications'));
jest.mock('@/hooks/use-theme');
jest.mock('@/hooks/use-tenant-pathname', () => ({
  __esModule: true,
  default: () => ({ getTo: (to: string) => to }),
}));

const app = {
  id: 'reader',
  name: 'Reader',
  type: ApplicationType.SPA,
  isThirdParty: false,
  customClientMetadata: {},
};

const deviceApp = {
  ...app,
  type: ApplicationType.Native,
  customClientMetadata: { isDeviceFlow: true },
};

const favicon = 'https://example.com/favicon.ico';
const darkFavicon = 'https://example.com/dark.ico';
const logoUrl = 'https://example.com/logo.png';
const darkLogoUrl = 'https://example.com/dark.png';
const branding = { favicon, darkFavicon, logoUrl, darkLogoUrl };

const preview = (data: React.ComponentProps<typeof ApplicationPreview>['data']) => (
  <MemoryRouter>
    <ApplicationPreview data={data} />
  </MemoryRouter>
);

beforeEach(() => {
  jest.mocked(useTheme).mockReturnValue(Theme.Light);
});

it.each([
  [Theme.Light, branding, favicon],
  [Theme.Dark, branding, darkFavicon],
  [Theme.Light, { darkFavicon, logoUrl }, darkFavicon],
  [Theme.Dark, { favicon, darkLogoUrl }, favicon],
  [Theme.Light, { logoUrl, darkLogoUrl }, logoUrl],
  [Theme.Dark, { logoUrl, darkLogoUrl }, darkLogoUrl],
  [Theme.Light, { darkLogoUrl }, darkLogoUrl],
  [Theme.Dark, { logoUrl }, logoUrl],
] as const)('chooses %s theme image from %p', (theme, images, expected) => {
  jest.mocked(useTheme).mockReturnValue(theme);
  render(preview({ ...app, isThirdParty: true, branding: images }));
  expect(screen.getByAltText('').getAttribute('src')).toBe(expected);
});

it('keeps the device flow icon, label and link on error', () => {
  const { container } = render(preview({ ...deviceApp, branding }));
  fireEvent.error(screen.getByAltText(''));
  expect(screen.queryByAltText('')).toBeNull();
  expect(container.querySelector('svg')?.dataset.fileName).toBe('SvgDeviceFlowApp');
  expect(screen.getByRole('link', { name: app.name }).getAttribute('href')).toBe(
    '/applications/reader'
  );
  expect(screen.getByText(/application_details.device_flow_tag/)).toBeTruthy();
});

it('retries a failed image when the URL or theme changes', () => {
  const { rerender } = render(preview({ ...app, branding }));
  fireEvent.error(screen.getByAltText(''));

  rerender(preview({ ...app, branding: { logoUrl } }));
  expect(screen.getByAltText('').getAttribute('src')).toBe(logoUrl);
  fireEvent.error(screen.getByAltText(''));

  jest.mocked(useTheme).mockReturnValue(Theme.Dark);
  rerender(preview({ ...app, branding: { logoUrl } }));
  expect(screen.getByAltText('').getAttribute('src')).toBe(logoUrl);
});

it.each([
  [app, 'SvgSinglePageApp'],
  [{ ...app, isThirdParty: true, branding: {} }, 'SvgThirdPartyApp'],
  [{ ...app, type: ApplicationType.SAML, branding: {} }, 'SvgThirdPartyApp'],
  [{ ...app, type: ApplicationType.MachineToMachine, branding }, 'SvgMachineToMachine'],
  [dynamicAppRow, 'SvgDynamicApp'],
] as const)('keeps the existing icon for %p', (data, icon) => {
  const { container } = render(preview(data));
  expect(screen.queryByAltText('')).toBeNull();
  expect(container.querySelector('svg')?.dataset.fileName).toBe(icon);
});
