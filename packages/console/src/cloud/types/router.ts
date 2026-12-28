import type router from '@logto/cloud/routes';
import {
  type consoleSsoRouter,
  type emailLogsRouter,
  type selfHostedLicensesRouter,
  type tenantAuthRouter,
  type userStripeCustomersRouter,
  type userSubscriptionsRouter,
} from '@logto/cloud/routes';
import { type Nullable } from '@silverhand/essentials';
import { type GuardedPayload, type GuardedResponse, type RouterRoutes } from '@withtyped/client';

type GetRoutes = RouterRoutes<typeof router>['get'];
type PostRoutes = RouterRoutes<typeof router>['post'];
type GetTenantAuthRoutes = RouterRoutes<typeof tenantAuthRouter>['get'];
type GetEmailLogsRoutes = RouterRoutes<typeof emailLogsRouter>['get'];
type GetUserStripeCustomersRoutes = RouterRoutes<typeof userStripeCustomersRouter>['get'];

/** Billing facts for a user-owned subscription, independent of its service resources. */
export type UserSubscription = GuardedResponse<
  RouterRoutes<typeof userSubscriptionsRouter>['get']['/api/me/user-subscriptions']
>['subscriptions'][number];

/** A page of authorized invoices for the user's own subscriptions, newest first, without drafts. */
export type UserSubscriptionInvoicesResponse = GuardedResponse<
  RouterRoutes<typeof userSubscriptionsRouter>['get']['/api/me/user-subscriptions/invoices']
>;

export type UserSubscriptionInvoice = UserSubscriptionInvoicesResponse['invoices'][number];

/** The paginated hosted-email log page returned by the cloud email-logs endpoint. */
export type TenantEmailLogsResponse = GuardedResponse<
  GetEmailLogsRoutes['/api/tenants/:tenantId/email-logs']
>;

/** A single hosted-email log entry (redacted by the endpoint's response whitelist). */
export type TenantEmailLog = TenantEmailLogsResponse['logs'][number];

export type GetArrayElementType<T> = T extends Array<infer U> ? U : never;

export type Subscription = GuardedResponse<GetRoutes['/api/tenants/:tenantId/subscription']>;

// Older Cloud responses omit the billing fields and enforcement mode.
export type HostedEmailUsage = GuardedResponse<
  GetRoutes['/api/tenants/:tenantId/subscription/hosted-email-usage']
> & {
  mode?: 'count-only' | 'billing' | 'hard-cap';
  billingStartsAt?: Nullable<string>;
  overageRateMicroUsd?: number;
  overageCostMicroUsd?: number;
};

/**
 * A billing Customer linked to the current user. `name` and `email` are `null` when the Stripe
 * Customer has none, and absent when Stripe could not be reached.
 */
export type BillingCustomer = GetArrayElementType<
  GuardedResponse<GetUserStripeCustomersRoutes['/api/me/stripe-customers']>
>;

/** The Checkout body fields that carry the caller's billing Customer choice; the route refuses both at once. */
export type CheckoutCustomerChoice = Pick<
  GuardedPayload<PostRoutes['/api/checkout-session']>['body'],
  'customerId' | 'newCustomer'
>;

export type TenantUsageAddOnSkus = GuardedResponse<
  GetRoutes['/api/tenants/:tenantId/subscription/add-on-skus']
>;

export type SystemLimit = GuardedResponse<GetRoutes['/api/tenants/my/subscription']>['systemLimit'];

export type SubscriptionUsageResponse = GuardedResponse<
  GetRoutes['/api/tenants/:tenantId/subscription-usage']
>;

export type SubscriptionQuota = Omit<
  SubscriptionUsageResponse['quota'],
  // Drop once `@logto/cloud` no longer declares the legacy Actions quota key.
  | 'inlineHooksEnabled'
  // Since we are deprecating the `organizationsEnabled` key soon (use `organizationsLimit` instead), we exclude it from the quota keys for now to avoid confusion.
  | 'organizationsEnabled'
>;

export type LogtoSkuResponse = Omit<
  GetArrayElementType<GuardedResponse<GetRoutes['/api/skus']>>,
  'quota'
> & {
  // Drop the legacy key once `@logto/cloud` stops declaring it on SKU quotas.
  quota: Omit<
    GetArrayElementType<GuardedResponse<GetRoutes['/api/skus']>>['quota'],
    'inlineHooksEnabled'
  >;
};

export type SubscriptionCountBasedUsage = Omit<
  SubscriptionUsageResponse['usage'],
  // Drop once `@logto/cloud` no longer declares the legacy Actions quota key.
  | 'inlineHooksEnabled'
  // Since we are deprecating the `organizationsEnabled` key soon (use `organizationsLimit` instead), we exclude it from the usage keys for now to avoid confusion.
  | 'organizationsEnabled'
>;
export type SubscriptionResourceScopeUsage = SubscriptionUsageResponse['resources'];
export type SubscriptionRoleScopeUsage = Omit<
  SubscriptionUsageResponse['roles'],
  // Since we are deprecating the `organizationsEnabled` key soon (use `organizationsLimit` instead), we exclude it from the quota keys for now to avoid confusion.
  'organizationsEnabled'
>;

export type SubscriptionPeriodicUsage = GuardedResponse<
  GetRoutes['/api/tenants/:tenantId/subscription/periodic-usage']
>;

export type InvoicesResponse = GuardedResponse<GetRoutes['/api/tenants/:tenantId/invoices']>;

export type InvitationResponse = GuardedResponse<GetRoutes['/api/invitations/:invitationId']>;

export type InvitationListResponse = GuardedResponse<GetRoutes['/api/invitations']>;

/** Type for the response of the `/api/tenants` endpoint. */
export type TenantResponse = GetArrayElementType<GuardedResponse<GetRoutes['/api/tenants']>>;

// Start of the auth routes types. Accessing the auth routes requires an organization token.
export type TenantMemberResponse = GetArrayElementType<
  GuardedResponse<GetTenantAuthRoutes['/api/tenants/:tenantId/members']>
>;

export type TenantInvitationResponse = GetArrayElementType<
  GuardedResponse<GetTenantAuthRoutes['/api/tenants/:tenantId/invitations']>
>;

export type TenantSettingsResponse = GuardedResponse<
  GetTenantAuthRoutes['/api/tenants/:tenantId/settings']
>;
// End of the auth routes types

export type RegionResponse = GetArrayElementType<
  GuardedResponse<GetRoutes['/api/me/regions']>['regions']
>;

export type LogtoEnterpriseResponse = GetArrayElementType<
  GuardedResponse<GetRoutes['/api/me/logto-enterprises']>['logtoEnterprises']
>;

export type LogtoEnterpriseSubscriptionResponse = GuardedResponse<
  GetRoutes['/api/me/logto-enterprises/:id']
>;

export type LogtoEnterpriseSubscriptionInvoiceResponse = GetArrayElementType<
  GuardedResponse<GetRoutes['/api/me/logto-enterprises/:id/invoices']>['invoices']
>;

/** A customer-owned connector returned by the global Console SSO API. */
export type ConsoleSsoConnector = GuardedResponse<
  RouterRoutes<typeof consoleSsoRouter>['get']['/api/me/console-sso/connectors']
>[number];

/** A domain challenge or an authoritative Core binding returned by the global Console SSO API. */
export type ConsoleSsoDomain = GuardedResponse<
  RouterRoutes<
    typeof consoleSsoRouter
  >['post']['/api/me/console-sso/connectors/:connectorId/domains']
>;

/** Account-level license metadata, without signed keys. */
export type SelfHostedLicenseSummary = GuardedResponse<
  RouterRoutes<typeof selfHostedLicensesRouter>['get']['/api/me/self-hosted-licenses']
>[number];

/** License metadata with its deployments, their latest usage, and the current usage warnings. */
export type SelfHostedLicenseDetails = GuardedResponse<
  RouterRoutes<typeof selfHostedLicensesRouter>['get']['/api/me/self-hosted-licenses/:id']
>;

/** The production and non-production keys returned by explicit issuance. */
export type SelfHostedLicenseKeys = GuardedResponse<
  RouterRoutes<typeof selfHostedLicensesRouter>['post']['/api/me/self-hosted-licenses/:id/keys']
>;
