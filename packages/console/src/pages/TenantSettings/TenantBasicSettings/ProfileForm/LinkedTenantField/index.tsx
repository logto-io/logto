import { ReservedPlanId, TenantRole, TenantTag } from '@logto/schemas';
import { useContext } from 'react';
import { useController, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { useAuthedCloudApi, useCloudApi } from '@/cloud/hooks/use-cloud-api';
import TenantInfo from '@/components/TenantInfo';
import { latestProPlanId } from '@/consts/subscriptions';
import { TenantsContext } from '@/contexts/TenantsProvider';
import Button from '@/ds-components/Button';
import DynamicT from '@/ds-components/DynamicT';
import FormField from '@/ds-components/FormField';
import Select from '@/ds-components/Select';
import useAvailableRegions from '@/hooks/use-available-regions';
import { useConfirmModal } from '@/hooks/use-confirm-modal';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';
import { trySubmitSafe } from '@/utils/form';
import { isPaidPlan } from '@/utils/subscription';

import styles from './index.module.scss';

function LinkedTenantField() {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { currentTenant, isDevTenant, tenants, resetTenants } = useContext(TenantsContext);
  const { getRegionByName } = useAvailableRegions();
  const {
    access: { canManageTenant },
  } = useCurrentTenantScopes();
  const api = useCloudApi();
  const tenantApi = useAuthedCloudApi();
  const { show } = useConfirmModal();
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
  const isFreeTenant = subscription.planId === ReservedPlanId.Free;
  const showSelector =
    currentTenant.tag === TenantTag.Production &&
    !currentTenant.isSuspended &&
    subscription.status !== 'canceled' &&
    (isFreeTenant || isPaidPlan(subscription.planId, subscription.isEnterprisePlan));

  if (!linkedTenant && !showSelector) {
    return null;
  }

  const onSubmit = handleSubmit(
    trySubmitSafe(async ({ devTenantId }) => {
      const params = { tenantId: currentTenant.id };
      if (linkedTenant) {
        const linkedName = linkedTenant.name ?? linkedTenant.id;
        const devTenant = isDevTenant ? currentTenant.name : linkedName;
        const [confirmed] = await show({
          title: (
            <DynamicT
              forKey="tenants.linked_tenant.unlink_title"
              interpolation={{ devTenant, tenant: isDevTenant ? linkedName : currentTenant.name }}
            />
          ),
          ModalContent: t('tenants.linked_tenant.unlink_warning', { tenant: devTenant }),
          confirmButtonText: 'tenants.linked_tenant.unlink',
        });
        if (!confirmed) {
          return;
        }
        await tenantApi.delete('/api/tenants/:tenantId/linked-tenant', { params });
      } else {
        await tenantApi.put('/api/tenants/:tenantId/linked-tenant', {
          params,
          body: { devTenantId },
        });
      }
      resetTenants(await api.get('/api/tenants'));
      reset();
    })
  );

  if (linkedTenant) {
    return (
      <FormField
        title={
          isDevTenant ? 'tenants.linked_tenant.production' : 'tenants.linked_tenant.development'
        }
        description={
          isDevTenant
            ? 'tenants.linked_tenant.dev_description'
            : 'tenants.linked_tenant.description'
        }
      >
        <div className={styles.linked}>
          <TenantInfo
            name={linkedTenant.name ?? linkedTenant.id}
            regionName={linkedTenant.regionName}
            tag={isDevTenant ? TenantTag.Production : TenantTag.Development}
            planId={tenants.find(({ id }) => id === linkedTenant.id)?.subscription.planId}
          />
          {canManageTenant && (
            <Button
              title="tenants.linked_tenant.unlink"
              isLoading={isSubmitting}
              onClick={onSubmit}
            />
          )}
        </div>
      </FormField>
    );
  }

  const options = tenants
    .filter(
      (tenant) =>
        !isFreeTenant &&
        tenant.tag === TenantTag.Development &&
        !tenant.linkedTenant &&
        tenant.roles?.some(({ name }) => name === TenantRole.Admin) &&
        getRegionByName(tenant.regionName)?.isPrivate === false
    )
    .map(({ id, name, regionName, tag }) => ({
      value: id,
      title: `${name} (${regionName})`,
      dropdownTitle: <TenantInfo name={name} regionName={regionName} tag={tag} />,
    }));
  const description =
    canManageTenant && options.length === 0
      ? 'tenants.linked_tenant.no_tenants'
      : 'tenants.linked_tenant.description';

  return (
    <FormField
      title="tenants.linked_tenant.development"
      featureTag={{ isVisible: isFreeTenant, plan: latestProPlanId }}
      description={isFreeTenant ? 'tenants.linked_tenant.free_description' : description}
    >
      <div className={styles.row}>
        <Select
          isSearchEnabled
          hasSelectedOptionIndicator
          className={styles.select}
          options={options}
          value={field.value}
          placeholder={
            <span className={styles.placeholder}>{t('tenants.linked_tenant.placeholder')}</span>
          }
          isReadOnly={!canManageTenant || options.length === 0 || isSubmitting}
          onChange={field.onChange}
        />
        {canManageTenant && (
          <Button
            type="primary"
            title="tenants.linked_tenant.link"
            disabled={!options.some(({ value }) => value === field.value)}
            isLoading={isSubmitting}
            onClick={onSubmit}
          />
        )}
      </div>
    </FormField>
  );
}

export default LinkedTenantField;
