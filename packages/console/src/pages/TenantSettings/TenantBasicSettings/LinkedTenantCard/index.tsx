import { TenantRole, TenantTag } from '@logto/schemas';
import { useContext, useState } from 'react';
import { useController, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { useAuthedCloudApi, useCloudApi } from '@/cloud/hooks/use-cloud-api';
import FormCard from '@/components/FormCard';
import { TenantsContext } from '@/contexts/TenantsProvider';
import Button from '@/ds-components/Button';
import ConfirmModal from '@/ds-components/ConfirmModal';
import Select from '@/ds-components/Select';
import useAvailableRegions from '@/hooks/use-available-regions';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';
import { trySubmitSafe } from '@/utils/form';
import { isPaidPlan } from '@/utils/subscription';

import styles from './index.module.scss';

function LinkedTenantCard() {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { currentTenant, isDevTenant, tenants, resetTenants } = useContext(TenantsContext);
  const { getRegionByName } = useAvailableRegions();
  const {
    access: { canManageTenant },
  } = useCurrentTenantScopes();
  const api = useCloudApi();
  const tenantApi = useAuthedCloudApi();
  const [isOpen, setIsOpen] = useState(false);
  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm({ defaultValues: { devTenantId: '' } });
  const { field } = useController({ control, name: 'devTenantId' });

  if (!currentTenant || getRegionByName(currentTenant.regionName)?.isPrivate !== false) {
    return null;
  }

  const { linkedTenant, subscription } = currentTenant;
  const canLink =
    currentTenant.tag === TenantTag.Production &&
    !currentTenant.isSuspended &&
    subscription.status !== 'canceled' &&
    isPaidPlan(subscription.planId, subscription.isEnterprisePlan);

  if (!linkedTenant && !canLink) {
    return null;
  }

  const options = tenants
    .filter(
      (tenant) =>
        tenant.tag === TenantTag.Development &&
        !tenant.linkedTenant &&
        tenant.roles?.some(({ name }) => name === TenantRole.Admin) &&
        getRegionByName(tenant.regionName)?.isPrivate === false
    )
    .map(({ id, name }) => ({ value: id, title: `${name} (${id})` }));
  const action = linkedTenant ? 'tenants.linked_tenant.unlink' : 'tenants.linked_tenant.link';
  const onConfirm = handleSubmit(
    trySubmitSafe(async ({ devTenantId }) => {
      const params = { tenantId: currentTenant.id };
      await (linkedTenant
        ? tenantApi.delete('/api/tenants/:tenantId/linked-tenant', { params })
        : tenantApi.put('/api/tenants/:tenantId/linked-tenant', {
            params,
            body: { devTenantId },
          }));
      resetTenants(await api.get('/api/tenants'));
      setIsOpen(false);
    })
  );

  return (
    <FormCard
      title={isDevTenant ? 'tenants.linked_tenant.production' : 'tenants.linked_tenant.development'}
    >
      <div className={styles.row}>
        <span>
          {linkedTenant
            ? (linkedTenant.name ?? linkedTenant.id)
            : t('tenants.linked_tenant.description')}
        </span>
        {canManageTenant && (
          <Button
            title={action}
            onClick={() => {
              reset();
              setIsOpen(true);
            }}
          />
        )}
      </div>
      {canManageTenant && (
        <ConfirmModal
          isOpen={isOpen}
          title={
            linkedTenant ? 'tenants.linked_tenant.unlink_title' : 'tenants.linked_tenant.link_title'
          }
          confirmButtonText={action}
          confirmButtonType={linkedTenant ? 'danger' : 'primary'}
          isConfirmButtonDisabled={
            !linkedTenant && !options.some(({ value }) => value === field.value)
          }
          isLoading={isSubmitting}
          onCancel={() => {
            setIsOpen(false);
          }}
          onConfirm={onConfirm}
        >
          {linkedTenant ? (
            t('tenants.linked_tenant.unlink_warning', {
              tenant: linkedTenant.name ?? linkedTenant.id,
            })
          ) : (
            <>
              <div>{t('tenants.linked_tenant.link_hint')}</div>
              {options.length > 0 ? (
                <Select
                  isSearchEnabled
                  options={options}
                  value={field.value}
                  placeholder={t('general.select')}
                  onChange={field.onChange}
                />
              ) : (
                t('tenants.linked_tenant.no_tenants')
              )}
            </>
          )}
        </ConfirmModal>
      )}
    </FormCard>
  );
}

export default LinkedTenantCard;
