import { ApplicationType, Theme } from '@logto/schemas';
import { useTranslation } from 'react-i18next';

import ApplicationIcon from '@/components/ApplicationIcon';
import ImageWithErrorFallback from '@/ds-components/ImageWithErrorFallback';
import useTheme from '@/hooks/use-theme';
import {
  applicationTypeI18nKey,
  isDynamicAppRow,
  type ApplicationWithBranding,
  type DynamicAppRow,
} from '@/types/applications';

import ItemPreview from '.';
import DynamicAppPreview from './DynamicAppPreview';
import styles from './index.module.scss';

const applicationsPathname = '/applications';
const buildDetailsPathname = (id: string) => `${applicationsPathname}/${id}`;

type Props = {
  readonly data:
    | Pick<
        ApplicationWithBranding,
        'id' | 'name' | 'isThirdParty' | 'type' | 'customClientMetadata' | 'branding'
      >
    | DynamicAppRow;
};

function ApplicationPreview({ data }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const theme = useTheme();

  if (isDynamicAppRow(data)) {
    return <DynamicAppPreview />;
  }

  const { id, name, isThirdParty, type, customClientMetadata, branding } = data;
  const { favicon, darkFavicon, logoUrl, darkLogoUrl } =
    type === ApplicationType.MachineToMachine ? {} : (branding ?? {});
  const iconUrl =
    theme === Theme.Dark
      ? (darkFavicon ?? favicon ?? darkLogoUrl ?? logoUrl)
      : (favicon ?? darkFavicon ?? logoUrl ?? darkLogoUrl);

  const { isDeviceFlow } = customClientMetadata;
  const subtitle = [
    t(`${applicationTypeI18nKey[type]}.title`),
    isDeviceFlow && t('application_details.device_flow_tag'),
  ]
    .filter(Boolean)
    .join(' | ');

  return (
    <ItemPreview
      title={name}
      subtitle={subtitle}
      icon={
        <ImageWithErrorFallback
          key={`${theme}-${iconUrl}`}
          src={iconUrl}
          alt=""
          referrerPolicy="no-referrer"
          containerClassName={styles.icon}
          className={styles.icon}
          fallbackElement={
            <ApplicationIcon type={type} isThirdParty={isThirdParty} isDeviceFlow={isDeviceFlow} />
          }
        />
      }
      to={buildDetailsPathname(id)}
    />
  );
}
export default ApplicationPreview;
