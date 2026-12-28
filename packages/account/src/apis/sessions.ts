import type {
  GetAccountUserSessionsResponse,
  GetUserApplicationGrantsResponse,
} from '@logto/schemas';
import { isObject, trySafe } from '@silverhand/essentials';
import type { Hooks } from 'ky';

import { isDevFeaturesEnabled } from '@ac/constants/env';

import { createAuthenticatedKy } from './base-ky';

export const getSessions = async (accessToken: string): Promise<GetAccountUserSessionsResponse> => {
  return createAuthenticatedKy(accessToken)
    .get('/api/my-account/sessions')
    .json<GetAccountUserSessionsResponse>();
};

export const revokeSession = async (accessToken: string, sessionId: string): Promise<void> => {
  await createAuthenticatedKy(accessToken).delete(`/api/my-account/sessions/${sessionId}`, {
    searchParams: { revokeGrantsTarget: 'all' },
  });
};

export const getGrants = async (accessToken: string): Promise<GetUserApplicationGrantsResponse> => {
  return createAuthenticatedKy(accessToken)
    .get('/api/my-account/grants', {
      searchParams: { appType: 'thirdParty' },
    })
    .json<GetUserApplicationGrantsResponse>();
};

// Access is already revoked when only session cleanup fails. Handle each response before
// Ky retries a grant DELETE or the page picks the first error across devices.
const revocationHooks: Hooks = {
  afterResponse: [
    async (_request, _options, response) => {
      // DEV: Incremental organization consent
      if (!isDevFeaturesEnabled || response.status !== 500) {
        return;
      }

      const body: unknown = await trySafe(async () => response.json());
      if (
        isObject(body) &&
        'code' in body &&
        body.code === 'oidc.failed_to_cleanup_session_authorization'
      ) {
        return new Response(null, { status: 204 });
      }
    },
  ],
};

export const revokeGrant = async (accessToken: string, grantId: string): Promise<void> => {
  await createAuthenticatedKy(accessToken).delete(`/api/my-account/grants/${grantId}`, {
    hooks: revocationHooks,
  });
};

export const revokeOrganizationAccess = async (
  accessToken: string,
  applicationId: string,
  organizationId: string
): Promise<void> => {
  await createAuthenticatedKy(accessToken).delete(
    `/api/my-account/applications/${encodeURIComponent(applicationId)}/consent-organizations/${encodeURIComponent(organizationId)}`,
    // If the first response is lost, retrying a successful deletion would return 404.
    { retry: 0 }
  );
};

export const revokeApplicationAccess = async (
  accessToken: string,
  applicationId: string
): Promise<void> => {
  await createAuthenticatedKy(accessToken).delete(
    `/api/my-account/applications/${encodeURIComponent(applicationId)}`,
    // A 500 can mean partial revocation. Do not repeat the DELETE automatically.
    { retry: 0, hooks: revocationHooks }
  );
};
