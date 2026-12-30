import { type DefaultDomainConfig } from '@logto/schemas';
import { useContext } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { AppDataContext } from '@/contexts/AppDataProvider';
import CopyToClipboard from '@/ds-components/CopyToClipboard';
import DynamicT from '@/ds-components/DynamicT';
import Spacer from '@/ds-components/Spacer';
import Switch from '@/ds-components/Switch';
import Tag from '@/ds-components/Tag';
import useApi from '@/hooks/use-api';
import { useConfirmModal } from '@/hooks/use-confirm-modal';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';
import useCustomDomain from '@/hooks/use-custom-domain';
import useDefaultDomain, { defaultDomainConfigPath } from '@/hooks/use-default-domain';

import styles from './index.module.scss';

function DefaultDomain() {
  const { tenantEndpoint } = useContext(AppDataContext);
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { isDefaultDomainEnabled, hasDefaultDomainControl, mutate } = useDefaultDomain();
  const { activeCustomDomains } = useCustomDomain();
  const {
    access: { canManageTenant },
  } = useCurrentTenantScopes();
  const { show } = useConfirmModal();
  const api = useApi();
  const {
    handleSubmit,
    formState: { isSubmitting },
  } = useForm();

  if (!tenantEndpoint) {
    return null;
  }

  const { host } = tenantEndpoint;
  const needsCustomDomain = isDefaultDomainEnabled && activeCustomDomains.length === 0;

  const toggle = handleSubmit(async () => {
    if (isDefaultDomainEnabled) {
      const [confirmed] = await show({
        title: 'domain.default.disable_title',
        ModalContent: t('domain.default.disable_notice', { domain: host }),
        confirmButtonText: 'general.disable',
      });
      if (!confirmed) {
        return;
      }
    }

    await mutate(
      api
        .put(defaultDomainConfigPath, { json: { isDefaultDomainEnabled: !isDefaultDomainEnabled } })
        .json<DefaultDomainConfig>(),
      { revalidate: false, throwOnError: false }
    );
  });

  return (
    <div className={styles.container}>
      <div className={styles.domain}>{host}</div>
      <Tag status={isDefaultDomainEnabled ? 'success' : 'info'} type="state" variant="plain">
        <DynamicT
          forKey={isDefaultDomainEnabled ? 'domain.status.in_use' : 'domain.default.disabled'}
        />
      </Tag>
      <Spacer />
      {isDefaultDomainEnabled && <CopyToClipboard value={host} variant="icon" />}
      {hasDefaultDomainControl && (
        <Switch
          aria-label={t('domain.default.default_domain_field')}
          checked={isDefaultDomainEnabled}
          disabled={!canManageTenant || needsCustomDomain || isSubmitting}
          tooltip={needsCustomDomain && t('domain.default.active_custom_domain_required')}
          onChange={toggle}
        />
      )}
    </div>
  );
}

export default DefaultDomain;
