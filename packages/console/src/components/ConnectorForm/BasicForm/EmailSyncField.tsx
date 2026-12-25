import type { ConnectorConfigFormItem } from '@logto/connector-kit';
import { useTranslation } from 'react-i18next';

import { isEmailSyncSwitch } from '@/utils/connector-form';

import ConfigFormFields from '../ConfigForm/ConfigFormFields';

type Props = {
  readonly formItems?: ConnectorConfigFormItem[];
  readonly connectorFactoryId: string;
};

function EmailSyncField({ formItems, connectorFactoryId }: Props) {
  const { t } = useTranslation(undefined, {
    keyPrefix: 'admin_console.connector_details.email_sync',
  });
  // Custom connectors can declare several switches with different showConditions.
  // Let ConfigFormFields decide which one is visible as the form changes.
  const switches = formItems?.filter(isEmailSyncSwitch);

  if (!switches?.length) {
    return null;
  }

  const tips: Readonly<Record<string, string>> = t('tips', { returnObjects: true });
  const items = Object.hasOwn(tips, connectorFactoryId)
    ? switches.map((item) => ({
        ...item,
        label: t('label'),
        description: t('description'),
        tooltip: tips[connectorFactoryId],
      }))
    : switches;

  return <ConfigFormFields isEmailSyncWarningEnabled formItems={items} />;
}

export default EmailSyncField;
