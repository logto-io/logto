import { noop } from '@silverhand/essentials';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type * as React from 'react';
import ReactModal from 'react-modal';

import TopUp from './TopUp';

const mockChooseBillingCustomer = jest.fn();
const mockPost = jest.fn();

jest.mock('@/hooks/use-billing-customer-choice', () => ({
  useBillingCustomerChoice: () => ({ chooseBillingCustomer: mockChooseBillingCustomer }),
}));

jest.mock('@/cloud/hooks/use-messaging', () => ({
  useMessagingApi: () => ({ post: mockPost }),
  getMessagingWalletKey: (tenantId: string) => `/api/tenants/${tenantId}/wallet`,
}));

jest.mock('@/contexts/TenantsProvider', () => ({
  TenantsContext: jest.requireActual<typeof React>('react').createContext({
    currentTenantId: 'tenant-id',
  }),
}));

jest.mock('@/hooks/use-tenant-pathname', () => ({ __esModule: true, default: () => ({}) }));

jest.mock('@/components/FeatureTag', () => ({
  CombinedAddOnAndFeatureTag: () => null,
}));

jest.mock('@/scss/modal.module.scss', () => ({}));

const renderTopUp = (hasOwnBillingCustomer = false) =>
  render(
    <TopUp
      hasOwnBillingCustomer={hasOwnBillingCustomer}
      fee={{
        topUpMinAmountCents: 1000,
        topUpMaxAmountCents: 2010,
        platformFeeRateBps: 550,
        platformFeeMinCents: 80,
      }}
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

  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
  });

  it.each([
    { owned: true, choice: {} },
    { owned: false, choice: { customerId: 'cus_other' } },
    { owned: false, choice: { newCustomer: true } },
  ])('checks out with $choice when ownership is $owned', async ({ owned, choice }) => {
    const assign = jest.fn();
    jest.spyOn(window, 'location', 'get').mockReturnValue({ ...window.location, assign });
    mockChooseBillingCustomer.mockResolvedValueOnce(choice);
    mockPost.mockReturnValueOnce({
      json: async () => ({ redirectUri: 'https://payment.example.com' }),
    });
    renderTopUp(owned);

    await act(async () => {
      fireEvent.click(screen.getByText('admin_console.tenants.messaging.checkout'));
    });

    expect(mockChooseBillingCustomer).toHaveBeenCalledWith({ hasBillingCustomer: owned });
    expect(mockPost).toHaveBeenCalledWith('/api/tenants/tenant-id/wallet/top-up-checkout', {
      retry: 0,
      json: { amountCents: 2000, ...choice },
    });
    expect(assign).toHaveBeenCalledWith('https://payment.example.com');
  });

  it('keeps the entered amount without starting Checkout when the picker is canceled', async () => {
    renderTopUp();
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '12.34' } });
    await act(async () => {
      fireEvent.click(screen.getByText('admin_console.tenants.messaging.checkout'));
    });

    expect(mockChooseBillingCustomer).toHaveBeenCalledTimes(1);
    expect(mockPost).not.toHaveBeenCalled();
    expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('12.34');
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

  it.each(['0', '9.99', '20.11', '10.001', '-10', '1e2', ''])(
    'hides the quote and prevents checkout for invalid credit amount %s',
    (amount) => {
      renderTopUp();
      fireEvent.change(screen.getByRole('textbox'), { target: { value: amount } });

      expect(screen.getAllByText('—')).toHaveLength(2);
      expect(screen.getByText('admin_console.tenants.messaging.amount_error')).not.toBeNull();
      expect(
        screen.getByRole<HTMLButtonElement>('button', {
          name: 'admin_console.tenants.messaging.checkout',
        }).disabled
      ).toBe(true);

      fireEvent.change(screen.getByRole('textbox'), { target: { value: '10' } });
      expect(screen.getByText('$0.80')).not.toBeNull();
      expect(screen.getByText('$10.80')).not.toBeNull();
    }
  );
});
