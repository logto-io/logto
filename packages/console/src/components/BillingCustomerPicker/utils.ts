import { type BillingCustomer, type CheckoutCustomerChoice } from '@/cloud/types/router';

/** The picker value that stands for "New billing account"; Stripe Customer ids are `cus_…`, so it cannot collide. */
export const newBillingCustomer = 'new';

export const defaultBillingChoice = (customers: readonly BillingCustomer[]) =>
  customers.find(({ isDefault }) => isDefault)?.customerId ?? newBillingCustomer;

/** Omit the default Customer only when the API would choose it anyway. */
export const toCustomerChoice = (
  defaultChoice: string | undefined,
  selected: string
): CheckoutCustomerChoice => {
  if (selected === newBillingCustomer) {
    return { newCustomer: true };
  }

  return selected === defaultChoice ? {} : { customerId: selected };
};
