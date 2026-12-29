import { type AdminConsoleKey } from '@logto/phrases';
import { ReservedPlanId, TenantRole, TenantTag } from '@logto/schemas';
import { useContext } from 'react';
import { useController, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { useAuthedCloudApi } from '@/cloud/hooks/use-cloud-api';
import LearnMore from '@/components/LearnMore';
import TenantInfo from '@/components/TenantInfo';
import { logtoCloudDevTenantDataRetention } from '@/consts/external-links';
import { latestProPlanId } from '@/consts/subscriptions';
import { TenantsContext } from '@/contexts/TenantsProvider';
import Button from '@/ds-components/Button';
import DangerousRaw from '@/ds-components/DangerousRaw';
import DynamicT from '@/ds-components/DynamicT';
import FormField from '@/ds-components/FormField';
import Select from '@/ds-components/Select';
import useAvailableRegions from '@/hooks/use-available-regions';
import { useConfirmModal } from '@/hooks/use-confirm-modal';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';
import { trySubmitSafe } from '@/utils/form';
import { isPaidPlan } from '@/utils/subscription';

import styles from './index.module.scss';

const renderDescription = (key: AdminConsoleKey) => (
  <DangerousRaw>
    <DynamicT forKey={key} />
    <LearnMore href={logtoCloudDevTenantDataRetention} />
  </DangerousRaw>
);

function LinkedTenantField() {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { currentTenant, isDevTenant, tenants, linkTenants, unlinkTenant } =
    useContext(TenantsContext);
  const { getRegionByName } = useAvailableRegions();
  const {
    access: { canManageTenant },
  } = useCurrentTenantScopes();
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
        unlinkTenant(currentTenant.id);
      } else {
        await tenantApi.put('/api/tenants/:tenantId/linked-tenant', {
          params,
          body: { devTenantId },
        });
        linkTenants(currentTenant.id, devTenantId);
      }
      reset();
    })
  );

  if (linkedTenant) {
    return (
      <FormField
        title={
          isDevTenant ? 'tenants.linked_tenant.production' : 'tenants.linked_tenant.development'
        }
        description={renderDescription(
          isDevTenant
            ? 'tenants.linked_tenant.dev_description'
            : 'tenants.linked_tenant.description'
        )}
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

  if (isDevTenant) {
    return (
      <FormField title="tenants.linked_tenant.production">
        <div className={styles.unlinked}>
          {t('tenants.linked_tenant.not_linked')}
          <div className={styles.description}>
            {renderDescription('tenants.linked_tenant.unlinked_dev_description')}
          </div>
        </div>
      </FormField>
    );
  }

  const isFreeTenant = subscription.planId === ReservedPlanId.Free;
  const showSelector =
    currentTenant.tag === TenantTag.Production &&
    !currentTenant.isSuspended &&
    subscription.status !== 'canceled' &&
    (isFreeTenant || isPaidPlan(subscription.planId, subscription.isEnterprisePlan));

  if (!showSelector) {
    return null;
  }

  const candidates = new Map(
    tenants
      .filter(
        (tenant) =>
          !isFreeTenant &&
          tenant.tag === TenantTag.Development &&
          !tenant.linkedTenant &&
          tenant.roles?.some(({ name }) => name === TenantRole.Admin) &&
          getRegionByName(tenant.regionName)?.isPrivate === false
      )
      .map((tenant) => [tenant.id, tenant])
  );
  const description =
    canManageTenant && candidates.size === 0
      ? 'tenants.linked_tenant.no_tenants'
      : 'tenants.linked_tenant.description';

  return (
    <FormField
      title="tenants.linked_tenant.development"
      featureTag={{ isVisible: isFreeTenant, plan: latestProPlanId }}
      description={renderDescription(
        isFreeTenant ? 'tenants.linked_tenant.free_description' : description
      )}
    >
      <div className={styles.row}>
        <Select
          isSearchEnabled
          hasSelectedOptionIndicator
          className={styles.select}
          options={Array.from(candidates.values(), ({ id, name, regionName }) => ({
            value: id,
            title: `${name} (${regionName})`,
          }))}
          renderOption={({ value, title }) => {
            const tenant = candidates.get(value);
            return tenant ? (
              <TenantInfo name={tenant.name} regionName={tenant.regionName} tag={tenant.tag} />
            ) : (
              title
            );
          }}
          value={field.value}
          placeholder={
            <span className={styles.placeholder}>{t('tenants.linked_tenant.placeholder')}</span>
          }
          isReadOnly={!canManageTenant || candidates.size === 0 || isSubmitting}
          onChange={field.onChange}
        />
        {canManageTenant && (
          <Button
            type="primary"
            title="tenants.linked_tenant.link"
            disabled={!candidates.has(field.value)}
            isLoading={isSubmitting}
            onClick={onSubmit}
          />
        )}
      </div>
    </FormField>
  );
}

export default LinkedTenantField;
