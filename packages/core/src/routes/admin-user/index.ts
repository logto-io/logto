import type { ManagementApiRouter, RouterInitArgs } from '../types.js';

import adminUserBasicsRoutes from './basics.js';
import adminUserEnterpriseSsoRoutes from './enterprise-sso.js';
import adminUserGrantRoutes from './grants.js';
import adminUserMfaVerificationsRoutes from './mfa-verifications.js';
import adminUserOrganizationRoutes from './organization.js';
import adminUserPersonalAccessTokenRoutes from './personal-access-token.js';
import providerTokenRoutes from './provider-token.js';
import adminUserRoleRoutes from './role.js';
import adminUserSearchRoutes from './search.js';
import adminUserSessionRoutes from './session.js';
import adminUserSocialRoutes from './social.js';
import adminUserTrustedDeviceRoutes from './trusted-device.js';

export default function adminUserRoutes<T extends ManagementApiRouter>(...args: RouterInitArgs<T>) {
  adminUserBasicsRoutes(...args);
  adminUserRoleRoutes(...args);
  adminUserSearchRoutes(...args);
  adminUserSocialRoutes(...args);
  providerTokenRoutes(...args);
  adminUserOrganizationRoutes(...args);
  adminUserGrantRoutes(...args);
  adminUserMfaVerificationsRoutes(...args);
  adminUserPersonalAccessTokenRoutes(...args);
  adminUserEnterpriseSsoRoutes(...args);
  adminUserSessionRoutes(...args);
  adminUserTrustedDeviceRoutes(...args);
}
