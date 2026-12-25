import { useEffect, useRef } from 'react';
import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';

import FormCard from '@/components/FormCard';
import FormField from '@/ds-components/FormField';
import Switch from '@/ds-components/Switch';

import { type OidcConfigFormData } from './types';

function DemoAppsFormCard() {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console.oidc_configs' });
  const {
    register,
    formState: { isSubmitting },
  } = useFormContext<OidcConfigFormData>();
  const { hash } = useLocation();
  const card = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (hash === '#demo-apps') {
      card.current?.scrollIntoView({ block: 'start' });
    }
  }, [hash]);

  return (
    <div ref={card} id="demo-apps">
      <FormCard title="oidc_configs.demo_apps_card_title">
        <FormField title="oidc_configs.enable_demo_apps">
          <Switch
            {...register('demoApps.enabled')}
            aria-label={t('enable_demo_apps')}
            description="oidc_configs.demo_apps_description"
            disabled={isSubmitting}
          />
        </FormField>
      </FormCard>
    </div>
  );
}

export default DemoAppsFormCard;
