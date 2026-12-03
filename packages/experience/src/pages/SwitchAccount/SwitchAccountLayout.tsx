import { type PublicUserInfo } from '@logto/schemas';
import { type ReactNode, useContext } from 'react';

import StaticPageLayout from '@/Layout/StaticPageLayout';
import PageContext from '@/Providers/PageContextProvider/PageContext';
import UserProfile from '@/pages/Consent/UserProfile';
import LoadingLayer from '@/shared/components/LoadingLayer';
import PageMeta, { type Props as PageMetaProps } from '@/shared/components/PageMeta';
import { getBrandingLogoUrl } from '@/shared/utils/logo';

import styles from './index.module.scss';

type Props = {
  readonly user: PublicUserInfo;
  readonly title: ReactNode;
  readonly titleKey: PageMetaProps['titleKey'];
  readonly children: ReactNode;
};

const SwitchAccountLayout = ({ user, title, titleKey, children }: Props) => {
  const { experienceSettings, theme } = useContext(PageContext);

  if (!experienceSettings) {
    return <LoadingLayer />;
  }

  const {
    color: { isDarkModeEnabled },
    branding,
  } = experienceSettings;
  const logoUrl = getBrandingLogoUrl({ theme, branding, isDarkModeEnabled });

  return (
    <StaticPageLayout>
      <PageMeta titleKey={titleKey} />
      <div className={styles.container}>
        {logoUrl && <img className={styles.logo} src={logoUrl} alt="app logo" />}
        <div className={styles.title}>{title}</div>
        <UserProfile user={user} className={styles.userProfile} />
        {children}
      </div>
    </StaticPageLayout>
  );
};

export default SwitchAccountLayout;
