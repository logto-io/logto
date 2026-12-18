import { useContext, useState } from 'react';
import { useTranslation } from 'react-i18next';

import ConvertToProductionModal from '@/components/ConvertToProductionModal';
import { TenantsContext } from '@/contexts/TenantsProvider';
import Button from '@/ds-components/Button';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';
import useTenantPathname from '@/hooks/use-tenant-pathname';

import styles from './index.module.scss';

function SmsUpsell() {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { isDevTenant } = useContext(TenantsContext);
  const {
    access: { canManageTenant },
  } = useCurrentTenantScopes();
  const { navigate } = useTenantPathname();
  const [isConvertOpen, setIsConvertOpen] = useState(false);

  return (
    <>
      <div className={styles.upsellBanner}>
        <div className={styles.upsellContent}>
          <div className={styles.upsellTitle}>{t('tenants.messaging.upsell_title')}</div>
          <div className={styles.upsellDescription}>
            {t('tenants.messaging.upsell_description')}
          </div>
        </div>
        {canManageTenant && (
          <Button
            type="primary"
            title="upsell.upgrade_plan"
            onClick={() => {
              if (isDevTenant) {
                setIsConvertOpen(true);
              } else {
                void navigate('/tenant-settings/subscription');
              }
            }}
          />
        )}
      </div>
      {isConvertOpen && (
        <ConvertToProductionModal
          isOpen
          onClose={() => {
            setIsConvertOpen(false);
          }}
        />
      )}
    </>
  );
}

export default SmsUpsell;
