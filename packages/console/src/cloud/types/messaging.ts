import { type tenantMessagingRouter, type tenantWalletRouter } from '@logto/cloud/routes';
import { type GuardedResponse, type RouterRoutes } from '@withtyped/client';

type WalletRoutes = RouterRoutes<typeof tenantWalletRouter>;
type MessagingRoutes = RouterRoutes<typeof tenantMessagingRouter>['get'];

export type MessagingWallet = GuardedResponse<WalletRoutes['get']['/api/tenants/:tenantId/wallet']>;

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
