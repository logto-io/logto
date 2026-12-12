import { RoleType, type ScopeResponse } from '@logto/schemas';
import { useContext, useEffect, useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';
import { Trans, useTranslation } from 'react-i18next';
import ReactModal from 'react-modal';
import useSWR from 'swr';

import ContactUsPhraseLink from '@/components/ContactUsPhraseLink';
import QuotaGuardFooter from '@/components/QuotaGuardFooter';
import RequestDataError from '@/components/RequestDataError';
import RoleScopesTransfer from '@/components/RoleScopesTransfer';
import { countQuotaScopes } from '@/components/RoleScopesTransfer/utils';
import SkuName from '@/components/SkuName';
import { isDevFeaturesEnabled } from '@/consts/env';
import { SubscriptionDataContext } from '@/contexts/SubscriptionDataProvider';
import Button from '@/ds-components/Button';
import FormField from '@/ds-components/FormField';
import ModalLayout from '@/ds-components/ModalLayout';
import { Ring } from '@/ds-components/Spinner';
import type { RequestError } from '@/hooks/use-api';
import useApi from '@/hooks/use-api';
import modalStyles from '@/scss/modal.module.scss';

import styles from './index.module.scss';

type Props = {
  readonly roleId: string;
  readonly roleType: RoleType;
  readonly onClose: (success?: boolean) => void;
};

function AssignPermissionsModal({ roleId, roleType, onClose }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const {
    currentSubscription: { planId },
    currentSubscriptionRoleScopeUsage,
    currentSubscriptionQuota,
    hasSurpassedSubscriptionQuotaLimit,
  } = useContext(SubscriptionDataContext);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [scopes, setScopes] = useState<ScopeResponse[]>([]);
  const [initialScopes, setInitialScopes] = useState<ScopeResponse[]>();

  // Fine-grained Management API access: edit role permissions in place so already-assigned scopes
  // stay visible and checked in the picker for direct deselection and bulk read-only toggling.
  const isEditMode = isDevFeaturesEnabled;
  const {
    data: assignedScopes,
    error: assignedScopesError,
    isValidating: isValidatingAssignedScopes,
    mutate: mutateAssignedScopes,
  } = useSWR<ScopeResponse[], RequestError>(isEditMode && `api/roles/${roleId}/scopes`, {
    keepPreviousData: false,
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    dedupingInterval: 0,
  });

  useEffect(() => {
    if (
      !isEditMode ||
      initialScopes !== undefined ||
      isValidatingAssignedScopes ||
      !assignedScopes
    ) {
      return;
    }

    setInitialScopes(assignedScopes);
    setScopes(assignedScopes);
  }, [assignedScopes, initialScopes, isEditMode, isValidatingAssignedScopes]);

  const initialScopeIds = useMemo(
    () => new Set((initialScopes ?? []).map(({ id }) => id)),
    [initialScopes]
  );

  const hasChanges = useMemo(() => {
    if (!initialScopes) {
      return false;
    }

    if (scopes.length !== initialScopeIds.size) {
      return true;
    }

    return scopes.some(({ id }) => !initialScopeIds.has(id));
  }, [initialScopeIds, initialScopes, scopes]);

  const api = useApi();

  const handleAssign = async () => {
    if (isSubmitting) {
      return;
    }

    if (
      isEditMode
        ? !initialScopes || Boolean(assignedScopesError) || !hasChanges
        : scopes.length === 0
    ) {
      return;
    }

    setIsSubmitting(true);

    try {
      if (isEditMode) {
        await api.put(`api/roles/${roleId}/scopes`, {
          json: { scopeIds: scopes.map(({ id }) => id) },
        });
        await mutateAssignedScopes(scopes, { revalidate: false });
        toast.success(t('general.saved'));
      } else {
        await api.post(`api/roles/${roleId}/scopes`, {
          json: { scopeIds: scopes.map(({ id }) => id) },
        });
        toast.success(t('role_details.permission.permission_assigned'));
      }
      onClose(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Fine-grained Management API access: exclude built-in Management API scopes from
  // `scopesPerRoleLimit` when dev features are enabled (matching Core `PUT /roles/:id/scopes`).
  const addedQuotaScopeCount = countQuotaScopes(
    scopes.filter(({ id }) => !initialScopeIds.has(id))
  );
  const nextQuotaScopeCount = countQuotaScopes(scopes);

  const shouldBlockScopeAssignment = isEditMode
    ? Boolean(initialScopes) &&
      addedQuotaScopeCount > 0 &&
      hasSurpassedSubscriptionQuotaLimit('scopesPerRoleLimit', nextQuotaScopeCount)
    : hasSurpassedSubscriptionQuotaLimit(
        'scopesPerRoleLimit',
        (currentSubscriptionRoleScopeUsage[roleId] ?? 0) + countQuotaScopes(scopes)
      );

  const isLoadingAssignedScopes = isEditMode && !assignedScopesError && initialScopes === undefined;

  const isSubmitDisabled = isEditMode
    ? !initialScopes || Boolean(assignedScopesError) || !hasChanges
    : scopes.length === 0;

  return (
    <ReactModal
      isOpen
      shouldCloseOnEsc
      className={modalStyles.content}
      overlayClassName={modalStyles.overlay}
      onRequestClose={() => {
        onClose();
      }}
    >
      <ModalLayout
        title="role_details.permission.assign_title"
        subtitle={
          // Fine-grained Management API access: clarify multi-role scope union behavior for M2M roles.
          isDevFeaturesEnabled && roleType === RoleType.MachineToMachine
            ? 'role_details.permission.assign_m2m_subtitle'
            : 'role_details.permission.assign_subtitle'
        }
        learnMoreLink={{
          href: 'https://docs.logto.io/docs/recipes/rbac/manage-permissions-and-roles#manage-role-permissions',
          targetBlank: 'noopener',
        }}
        size="xlarge"
        footer={
          shouldBlockScopeAssignment ? (
            <QuotaGuardFooter>
              <Trans
                components={{
                  a: <ContactUsPhraseLink />,
                  planName: <SkuName skuId={planId} />,
                }}
              >
                {t('upsell.paywall.scopes_per_role', {
                  count: currentSubscriptionQuota.scopesPerRoleLimit ?? 0,
                })}
              </Trans>
            </QuotaGuardFooter>
          ) : (
            <Button
              isLoading={isSubmitting}
              disabled={isSubmitDisabled}
              htmlType="submit"
              title={isEditMode ? 'general.save' : 'role_details.permission.confirm_assign'}
              size="large"
              type="primary"
              onClick={handleAssign}
            />
          )
        }
        onClose={onClose}
      >
        <FormField title="role_details.permission.assign_form_field">
          {isEditMode && assignedScopesError ? (
            <RequestDataError
              error={assignedScopesError}
              onRetry={() => {
                void mutateAssignedScopes();
              }}
            />
          ) : isLoadingAssignedScopes ? (
            <div className={styles.loading} data-testid="assign-permissions-loading">
              <Ring />
            </div>
          ) : (
            <RoleScopesTransfer
              roleId={isEditMode ? undefined : roleId}
              roleType={roleType}
              value={scopes}
              onChange={setScopes}
            />
          )}
        </FormField>
      </ModalLayout>
    </ReactModal>
  );
}

export default AssignPermissionsModal;
