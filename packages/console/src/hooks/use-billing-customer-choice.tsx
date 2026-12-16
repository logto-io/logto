import { type userStripeCustomersRouter } from '@logto/cloud/routes';
import { trySafe } from '@silverhand/essentials';
import { useCallback, useRef } from 'react';

import { useCloudApi } from '@/cloud/hooks/use-cloud-api';
import { type CheckoutCustomerChoice, type Subscription } from '@/cloud/types/router';
import BillingCustomerPicker from '@/components/BillingCustomerPicker';
import { defaultBillingChoice, toCustomerChoice } from '@/components/BillingCustomerPicker/utils';

import { useConfirmModal } from './use-confirm-modal';

export const useBillingCustomerChoice = (checkout: 'subscription' | 'wallet' = 'subscription') => {
  const cloudApi = useCloudApi<typeof userStripeCustomersRouter>({ hideErrorToast: true });
  const { show } = useConfirmModal();
  const selected = useRef('');

  /**
   * Resolves to the Checkout body fields for the choice, or `undefined` when the user cancels.
   * Stable across renders, so callers can list it as a dependency.
   *
   * For top-ups, only a tenant Customer linked to the caller skips the picker.
   */
  const chooseBillingCustomer = useCallback(
    async (
      tenant?: Pick<Subscription, 'hasBillingCustomer'>
    ): Promise<CheckoutCustomerChoice | undefined> => {
      if (tenant && tenant.hasBillingCustomer !== false) {
        return {};
      }

      const getCustomers = async () => cloudApi.get('/api/me/stripe-customers');
      const customers =
        checkout === 'wallet'
          ? await getCustomers()
          : await trySafe(getCustomers, (error) => {
              console.warn('Failed to read the billing Customers; the default one applies.', error);
            });

      if (!customers?.length) {
        return {};
      }

      const initial = defaultBillingChoice(customers);
      // eslint-disable-next-line @silverhand/fp/no-mutation -- React ref assignment
      selected.current = initial;

      const [confirmed] = await show({
        ModalContent: () => (
          <BillingCustomerPicker
            customers={customers}
            defaultValue={initial}
            onChange={(value) => {
              // eslint-disable-next-line @silverhand/fp/no-mutation -- React ref assignment
              selected.current = value;
            }}
          />
        ),
        title: 'subscription.billing_customer_modal.title',
        confirmButtonText: 'general.continue',
        confirmButtonType: 'primary',
      });

      // Without an explicit choice, top-ups can bill a legacy tenant Customer instead of the default.
      return confirmed
        ? toCustomerChoice(checkout === 'wallet' ? undefined : initial, selected.current)
        : undefined;
    },
    [checkout, cloudApi, show]
  );

  return { chooseBillingCustomer };
};
