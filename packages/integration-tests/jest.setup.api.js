import { authedAdminTenantApi } from './lib/api/api.js';
import { resetSignInExperience } from './lib/helpers/sign-in-experience.js';

// Keep the admin tenant open for registration, which Logto closes once the first admin user is
// provisioned, and restore its default sentinel thresholds.
await authedAdminTenantApi.patch('sign-in-exp', {
  json: { signInMode: 'SignInAndRegister', sentinelPolicy: {} },
});

// Reset the tenant's sign-in experience before each test suite, so a suite that leaves it changed
// cannot decide whether the next one passes. When a suite starts leaving a new setting changed, add
// that setting to `defaultSignInExperienceSettings`.
await resetSignInExperience();
