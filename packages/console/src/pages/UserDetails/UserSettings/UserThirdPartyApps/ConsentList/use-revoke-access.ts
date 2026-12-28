import { isCimdClientId, type RequestErrorBody } from '@logto/schemas';
import { trySafe } from '@silverhand/essentials';
import { HTTPError } from 'ky';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

import { getDynamicAppDisplayName } from '@/components/DynamicAppName/utils';
import useApi from '@/hooks/use-api';

import type { GrantedThirdPartyAppRow } from '../use-user-third-party-grants';

export type Organization = GrantedThirdPartyAppRow['organizations'][number];

function useRevokeAccess(userId: string) {
  const api = useApi({ hideErrorToast: true });
  const { t } = useTranslation(undefined, {
    keyPrefix: 'admin_console.user_details.third_party_apps',
  });

  const revoke = async (path: string) => {
    try {
      await api.delete(path, { retry: 0 });
      return true;
    } catch (error: unknown) {
      if (!(error instanceof HTTPError)) {
        return false;
      }

      // Access has already been revoked when only session cleanup failed.
      const body = await trySafe(async () => error.response.json<RequestErrorBody>());
      return body?.code === 'oidc.failed_to_cleanup_session_authorization';
    }
  };

  return async (
    { applicationId, applicationName, grantIds }: GrantedThirdPartyAppRow,
    organization?: Organization
  ) => {
    const userPath = `api/applications/${applicationId}/users/${userId}`;

    if (organization) {
      try {
        await api.delete(`${userPath}/consent-organizations/${organization.id}`, { retry: 0 });
      } catch {
        toast.error(
          t('revoke_organization_access_failed', {
            app: applicationName,
            organization: organization.name,
          })
        );
      }
      return;
    }

    if (!isCimdClientId(applicationId)) {
      if (!(await revoke(`${userPath}/consent`))) {
        toast.error(t('revoke_all_failed', { app: applicationName }));
      }
      return;
    }

    const results = await Promise.all(
      grantIds.map(async (grantId) => revoke(`api/users/${userId}/grants/${grantId}`))
    );
    const count = results.filter((revoked) => !revoked).length;
    if (count > 0) {
      const app = getDynamicAppDisplayName(applicationId, applicationName);
      toast.error(t('grants_failed', { app, count }));
    }
  };
}

export default useRevokeAccess;
