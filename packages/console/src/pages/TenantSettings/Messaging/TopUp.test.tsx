import { noop } from '@silverhand/essentials';
import { fireEvent, render, screen } from '@testing-library/react';
import type * as React from 'react';
import ReactModal from 'react-modal';

import TopUp from './TopUp';

jest.mock('@/cloud/hooks/use-messaging', () => ({
  useMessagingApi: () => ({}),
  getMessagingWalletKey: (tenantId: string) => `/api/tenants/${tenantId}/wallet`,
}));

jest.mock('@/contexts/TenantsProvider', () => ({
  TenantsContext: jest.requireActual<typeof React>('react').createContext({
    currentTenantId: 'tenant-id',
  }),
}));

jest.mock('@/hooks/use-tenant-pathname', () => ({
  __esModule: true,
  default: () => ({ getUrl: (path: string) => new URL(path, window.location.origin) }),
}));

jest.mock('@/components/FeatureTag', () => ({
  CombinedAddOnAndFeatureTag: () => null,
}));

jest.mock('@/scss/modal.module.scss', () => ({}));

const renderTopUp = () =>
  render(
    <TopUp
      fee={{ topUpMinAmountCents: 1000, platformFeeRateBps: 550, platformFeeMinCents: 80 }}
      onBeforeLeave={async () => true}
      onClose={noop}
    />
  );

describe('Messaging top-up', () => {
  beforeAll(() => {
    const appElement = document.createElement('div');
    document.body.append(appElement);
    ReactModal.setAppElement(appElement);
  });

  it.each([
    ['10', '$0.80', '$10.80'],
    ['20.10', '$1.11', '$21.21'],
  ])(
    'previews the fee and total for $%s without deducting the fee from credits',
    (amount, fee, total) => {
      renderTopUp();
      fireEvent.change(screen.getByRole('textbox'), { target: { value: amount } });

      expect(screen.getByText(fee)).not.toBeNull();
      expect(screen.getByText(total)).not.toBeNull();
      expect(
        screen.getByRole<HTMLButtonElement>('button', {
          name: 'admin_console.tenants.messaging.checkout',
        }).disabled
      ).toBe(false);
    }
  );

  it.each(['9.99', '100000.01', '10.001', '-10', '1e2', ''])(
    'prevents checkout for invalid credit amount %s',
    (amount) => {
      renderTopUp();
      fireEvent.change(screen.getByRole('textbox'), { target: { value: amount } });

      expect(screen.getByText('admin_console.tenants.messaging.amount_error')).not.toBeNull();
      expect(
        screen.getByRole<HTMLButtonElement>('button', {
          name: 'admin_console.tenants.messaging.checkout',
        }).disabled
      ).toBe(true);
    }
  );
});
