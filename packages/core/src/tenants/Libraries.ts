import { ActionLibrary } from '#src/libraries/action.js';
import { createApplicationAccessControlLibrary } from '#src/libraries/application-access-control.js';
import { createApplicationLibrary } from '#src/libraries/application.js';
import { type CloudConnectionLibrary } from '#src/libraries/cloud-connection.js';
import type { ConnectorLibrary } from '#src/libraries/connector.js';
import { createCustomProfileFieldsLibrary } from '#src/libraries/custom-profile-fields/index.js';
import { createDomainLibrary } from '#src/libraries/domain.js';
import { type TenantRequestSlot } from '#src/libraries/hook/delivery.js';
import { createHookLibrary } from '#src/libraries/hook/index.js';
import { JwtCustomizerLibrary } from '#src/libraries/jwt-customizer.js';
import type { LogtoConfigLibrary } from '#src/libraries/logto-config.js';
import { OidcPrivateKeyLibrary } from '#src/libraries/oidc-private-key.js';
import { createOneTimeTokenLibrary } from '#src/libraries/one-time-token.js';
import { OrganizationInvitationLibrary } from '#src/libraries/organization-invitation.js';
import { createPasscodeLibrary } from '#src/libraries/passcode.js';
import { createPhraseLibrary } from '#src/libraries/phrase.js';
import { createProtectedAppLibrary } from '#src/libraries/protected-app.js';
import { createProviderTokenLibrary } from '#src/libraries/provider-token.js';
import { QuotaLibrary } from '#src/libraries/quota.js';
import { createRoleScopeLibrary } from '#src/libraries/role-scope.js';
import { createSamlApplicationsLibrary } from '#src/libraries/saml-application/saml-applications.js';
import { createSamlSsoConnectorSigningKeyLibrary } from '#src/libraries/saml-sso-connector-signing-key.js';
import { createScopeLibrary } from '#src/libraries/scope.js';
import { createSessionLibrary } from '#src/libraries/session/index.js';
import { createSignInExperienceLibrary } from '#src/libraries/sign-in-experience/index.js';
import { createSocialLibrary } from '#src/libraries/social.js';
import { createSsoConnectorLibrary } from '#src/libraries/sso-connector.js';
import { type SubscriptionLibrary } from '#src/libraries/subscription.js';
import { createTrustedDevicePolicyLibrary } from '#src/libraries/trusted-device-policy.js';
import { createTrustedDeviceLibrary } from '#src/libraries/trusted-device.js';
import { createUserLibrary } from '#src/libraries/user.js';
import { createVerificationStatusLibrary } from '#src/libraries/verification-status.js';

import type Queries from './Queries.js';

export default class Libraries {
  users = createUserLibrary(this.tenantId, this.queries);
  phrases = createPhraseLibrary(this.queries);
  hooks = createHookLibrary(this.queries, {
    requestSlot: this.requestSlot,
  });

  actions = new ActionLibrary(
    this.tenantId,
    this.logtoConfigs,
    this.subscription,
    this.cloudConnection
  );

  scopes = createScopeLibrary(this.queries);
  socials = createSocialLibrary(this.queries, this.connectors);
  jwtCustomizers = new JwtCustomizerLibrary(
    this.tenantId,
    this.queries,
    this.cloudConnection,
    this.subscription,
    this.users,
    this.scopes
  );

  passcodes = createPasscodeLibrary(this.queries, this.connectors);
  applicationAccessControl = createApplicationAccessControlLibrary(this.queries);
  applications = createApplicationLibrary(this.queries);
  verificationStatuses = createVerificationStatusLibrary(this.queries);
  samlApplications = createSamlApplicationsLibrary(this.queries);
  samlSsoConnectorSigningKeys = createSamlSsoConnectorSigningKeyLibrary(this.queries);
  roleScopes = createRoleScopeLibrary(this.queries);
  domains = createDomainLibrary(this.queries, this.tenantId);
  protectedApps = createProtectedAppLibrary(this.queries);

  quota = new QuotaLibrary(
    this.tenantId,
    this.queries,
    this.connectors,
    this.cloudConnection,
    this.subscription
  );

  ssoConnectors = createSsoConnectorLibrary(this.queries);
  providerTokens = createProviderTokenLibrary(
    this.queries.secrets,
    this.socials,
    this.ssoConnectors
  );

  oneTimeTokens = createOneTimeTokenLibrary(this.queries);
  signInExperiences = createSignInExperienceLibrary(
    this.tenantId,
    this.queries,
    this.connectors,
    this.ssoConnectors,
    this.queries.wellKnownCache,
    this.subscription
  );

  organizationInvitations = new OrganizationInvitationLibrary(
    this.tenantId,
    this.queries,
    this.connectors
  );

  oidcPrivateKeys = new OidcPrivateKeyLibrary(this.queries);

  customProfileFields = createCustomProfileFieldsLibrary(this.queries);

  trustedDevicePolicy = createTrustedDevicePolicyLibrary(this.queries);

  trustedDevices = createTrustedDeviceLibrary(
    this.tenantId,
    this.queries.trustedDevices,
    this.trustedDevicePolicy
  );

  session = createSessionLibrary(this.queries);

  // eslint-disable-next-line max-params -- tenant-scoped library container accepts optional request slot for background webhook enqueues
  constructor(
    public readonly tenantId: string,
    private readonly queries: Queries,
    // Explicitly passing connector library to eliminate dependency issue
    private readonly connectors: ConnectorLibrary,
    private readonly cloudConnection: CloudConnectionLibrary,
    private readonly logtoConfigs: LogtoConfigLibrary,
    private readonly subscription: SubscriptionLibrary,
    private readonly requestSlot?: TenantRequestSlot
  ) {}
}
