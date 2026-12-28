import { type tenantMessagingRouter, type tenantWalletRouter } from '@logto/cloud/routes';
import { type GuardedResponse, type RouterRoutes } from '@withtyped/client';

type WalletRoutes = RouterRoutes<typeof tenantWalletRouter>;
type MessagingRoutes = RouterRoutes<typeof tenantMessagingRouter>['get'];

// The pinned Cloud package still exposes topUpFee instead of topUpLimits.
export type MessagingWallet = Omit<
  GuardedResponse<WalletRoutes['get']['/api/tenants/:tenantId/wallet']>,
  'topUpFee'
> & {
  topUpLimits: {
    topUpMinAmountCents: number;
    topUpMaxAmountCents: number;
  };
};

export type MessagingCountries = GuardedResponse<
  MessagingRoutes['/api/tenants/:tenantId/messaging']
>;

export type MessagingLogs = GuardedResponse<
  MessagingRoutes['/api/tenants/:tenantId/messaging/logs']
>;

export type WalletLedger = GuardedResponse<
  WalletRoutes['get']['/api/tenants/:tenantId/wallet/ledger']
>;

export type TopUpCheckout = GuardedResponse<
  WalletRoutes['post']['/api/tenants/:tenantId/wallet/top-up-checkout']
>;
