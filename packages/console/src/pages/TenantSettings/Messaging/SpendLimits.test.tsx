import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { HTTPError, type NormalizedOptions } from 'ky';
import { useState } from 'react';
import type * as React from 'react';

import { type MessagingWallet } from '@/cloud/types/messaging';
import type { EnvTestUtils } from '@/test-utils/env';

import SpendLimits from './SpendLimits';

const mockApiPatch = jest.fn();
const mockApiGet = jest.fn();
const mockHandleError = jest.fn();

jest.mock('react-hot-toast', () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));
jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/cloud/hooks/use-messaging', () => ({
  getMessagingWalletKey: () => '/wallet',
  useMessagingApi: () => ({ patch: mockApiPatch, get: mockApiGet }),
}));
jest.mock('@/hooks/use-api', () => ({
  useGlobalRequestErrorHandler: () => ({ handleError: mockHandleError }),
}));
jest.mock('@/components/FeatureTag', () => ({ CombinedAddOnAndFeatureTag: () => null }));
jest.mock('@/scss/modal.module.scss', () => ({}));
jest.mock('@/contexts/TenantsProvider', () => ({
  TenantsContext: jest.requireActual<typeof React>('react').createContext({
    currentTenantId: 'tenant-id',
  }),
}));

const defaultWallet: MessagingWallet = {
  hasOwnBillingCustomer: true,
  paidBalanceMicroUsd: 20_000_000,
  smsDailySpendMicroUsd: 0,
  smsDailySpendLimitMicroUsd: 50_000_000,
  emailDailySpendMicroUsd: 0,
  emailDailySpendLimitMicroUsd: null,
  usageDate: '2026-12-14',
  topUpFee: {
    topUpMinAmountCents: 1000,
    topUpMaxAmountCents: 500_000,
    platformFeeRateBps: 550,
    platformFeeMinCents: 80,
  },
};

const props = {
  isManageable: true,
  onSaved: jest.fn(),
  onRefreshed: jest.fn(),
  onDirtyChange: jest.fn(),
};

const createHttpError = (status: number) =>
  new HTTPError({ status } as Response, {} as Request, {} as NormalizedOptions);

const clickButton = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name: `admin_console.${name}` }));
};

beforeEach(() => {
  jest.clearAllMocks();
  mockApiPatch.mockReturnValue({ json: async () => defaultWallet });
});

it('follows wallet changes until the user edits the limit', () => {
  const editor = (limit: MessagingWallet['smsDailySpendLimitMicroUsd']) => (
    <SpendLimits {...props} wallet={{ ...defaultWallet, smsDailySpendLimitMicroUsd: limit }} />
  );
  const { rerender } = render(editor(null));
  const input = screen.getByRole<HTMLInputElement>('textbox');
  const save = screen.getByRole<HTMLButtonElement>('button', {
    name: 'admin_console.general.save',
  });
  rerender(editor(0));
  const toggle = screen.getByRole('checkbox');
  fireEvent.click(toggle);
  fireEvent.click(toggle);
  expect(input.value).toBe('0');
  expect(save.disabled).toBe(true);

  fireEvent.change(input, { target: { value: '3.21' } });
  rerender(editor(50_000_000));
  expect(input.value).toBe('3.21');
  expect(screen.getByRole('alert')).toBeTruthy();
  rerender(editor(3_210_000));
  expect(screen.queryByRole('alert')).toBeNull();
  expect(save.disabled).toBe(true);
});

it('ignores wallet usage changes while the limit is being edited', () => {
  const { rerender } = render(<SpendLimits {...props} wallet={defaultWallet} />);
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '12.34' } });
  rerender(
    <SpendLimits
      {...props}
      wallet={{ ...defaultWallet, paidBalanceMicroUsd: 1_000_000, smsDailySpendMicroUsd: 58_300 }}
    />
  );
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('12.34');
});

describe('when the limit was changed elsewhere before saving', () => {
  function Editor() {
    const [wallet, setWallet] = useState(defaultWallet);
    return <SpendLimits {...props} wallet={wallet} onRefreshed={setWallet} />;
  }

  const saveStaleDraft = async (current: MessagingWallet['smsDailySpendLimitMicroUsd']) => {
    mockApiGet.mockReturnValue({
      json: async () => ({ ...defaultWallet, smsDailySpendLimitMicroUsd: current }),
    });
    mockApiPatch.mockReturnValueOnce({
      json: async () => {
        throw createHttpError(409);
      },
    });
    render(<Editor />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '12.34' } });
    clickButton('general.save');
    await screen.findByRole('alert');
    expect(mockApiPatch).toHaveBeenCalledTimes(1);
    expect(mockHandleError).not.toHaveBeenCalled();
    expect(props.onSaved).not.toHaveBeenCalled();
    expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('12.34');
  };

  it.each([0, null])('replaces the current limit %s only after confirmation', async (current) => {
    await saveStaleDraft(current);
    clickButton('tenants.messaging.reapply_limit');
    await waitFor(() => {
      expect(props.onSaved).toHaveBeenCalledTimes(1);
    });
    expect(mockApiPatch).toHaveBeenLastCalledWith('/wallet/settings', {
      json: {
        smsDailySpendLimitMicroUsd: 12_340_000,
        expectedSmsDailySpendLimitMicroUsd: current,
      },
    });
  });

  it('discards the draft and shows the current limit', async () => {
    await saveStaleDraft(0);
    clickButton('general.discard');
    expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('0');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(mockApiPatch).toHaveBeenCalledTimes(1);
  });

  it('reports the conflict when the current limit cannot be loaded', async () => {
    mockApiGet.mockReturnValue({
      json: async () => {
        throw createHttpError(500);
      },
    });
    mockApiPatch.mockReturnValueOnce({
      json: async () => {
        throw createHttpError(409);
      },
    });
    render(<Editor />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '12.34' } });
    clickButton('general.save');
    await waitFor(() => {
      expect(mockHandleError).toHaveBeenCalledWith(expect.objectContaining({ status: 409 }));
    });
  });
});
