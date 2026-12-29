import { ApplicationType, Theme, type Application, type Resource } from '@logto/schemas';
import classNames from 'classnames';
import dayjs from 'dayjs';
import { useCallback, useContext, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import CheckPreviewDark from '@/assets/icons/check-demo-dark.svg?react';
import CheckPreview from '@/assets/icons/check-demo.svg?react';
import CreateRoleDark from '@/assets/icons/create-role-dark.svg?react';
import CreateRole from '@/assets/icons/create-role.svg?react';
import ExternalLinkIcon from '@/assets/icons/external-link.svg?react';
import SocialDark from '@/assets/icons/social-dark.svg?react';
import Social from '@/assets/icons/social.svg?react';
import ApplicationCreation from '@/components/ApplicationCreation';
import DemoAppEntry from '@/components/DemoAppEntry';
import { type SelectedGuide } from '@/components/Guide/GuideCard';
import GuideCardGroup from '@/components/Guide/GuideCardGroup';
import { useApiGuideMetadata, useAppGuideMetadata } from '@/components/Guide/hooks';
import PageMeta from '@/components/PageMeta';
import { ConnectorsTabs, convertToProductionThresholdDays } from '@/consts';
import { isCloud } from '@/consts/env';
import { TenantsContext } from '@/contexts/TenantsProvider';
import Button, { LinkButton } from '@/ds-components/Button';
import Card from '@/ds-components/Card';
import Spacer from '@/ds-components/Spacer';
import Tag from '@/ds-components/Tag';
import TextLink from '@/ds-components/TextLink';
import { isDevOnlyRegion } from '@/hooks/use-available-regions';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';
import useDocumentationUrl from '@/hooks/use-documentation-url';
import usePublicTenantEndpoint from '@/hooks/use-public-tenant-endpoint';
import useTenantPathname from '@/hooks/use-tenant-pathname';
import useTheme from '@/hooks/use-theme';
import useUserPreferences from '@/hooks/use-user-preferences';
import useWindowResize from '@/hooks/use-window-resize';

import CreateApiForm from '../ApiResources/components/CreateForm';
import ProtectedAppModal from '../Applications/components/ProtectedAppModal';

import ConvertToProductionCard from './ConvertToProductionCard';
import OssCloudUpsell from './OssCloudUpsell';
import styles from './index.module.scss';

const icons = {
  [Theme.Light]: { PreviewIcon: CheckPreview, SocialIcon: Social, RbacIcon: CreateRole },
  [Theme.Dark]: { PreviewIcon: CheckPreviewDark, SocialIcon: SocialDark, RbacIcon: CreateRoleDark },
};

function GetStarted() {
  const {
    access: { canManageTenant, isReadOnly },
  } = useCurrentTenantScopes();
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { navigate } = useTenantPathname();
  const { getDocumentationUrl } = useDocumentationUrl();
  const tenantEndpoint = usePublicTenantEndpoint();
  const { currentTenant, isDevTenant } = useContext(TenantsContext);
  const [selectedGuide, setSelectedGuide] = useState<SelectedGuide>();
  const { getStructuredAppGuideMetadata } = useAppGuideMetadata();
  const apiGuideMetadata = useApiGuideMetadata();
  const [showCreateAppForm, setShowCreateAppForm] = useState<boolean>(false);
  const [showCreateApiForm, setShowCreateApiForm] = useState<boolean>(false);
  // The number of visible guide cards to show in one row per the current screen width
  const [visibleCardCount, setVisibleCardCount] = useState(4);
  const containerRef = useRef<HTMLDivElement>(null);
  const theme = useTheme();
  const { PreviewIcon, SocialIcon, RbacIcon } = icons[theme];
  const {
    data: userPreferences,
    isLoaded: isUserPreferencesLoaded,
    update: updateUserPreferences,
  } = useUserPreferences();

  useWindowResize(() => {
    const containerWidth = containerRef.current?.clientWidth ?? 0;

    // Responsive breakpoints (1080, 680px) are defined in `GuideCardGroup` component SCSS,
    // and we need to keep them consistent.
    setVisibleCardCount(containerWidth > 1080 ? 4 : containerWidth > 680 ? 3 : 2);
  });

  /**
   * Slice the guide metadata as we only need to show 1 row of guide cards in get-started page
   */
  const featuredAppGuides = useMemo(
    () => getStructuredAppGuideMetadata().featured.slice(0, visibleCardCount),
    [visibleCardCount, getStructuredAppGuideMetadata]
  );

  const onClickAppGuide = useCallback((data: SelectedGuide) => {
    setShowCreateAppForm(true);
    setSelectedGuide(data);
  }, []);

  const onAppCreationCompleted = useCallback(
    (newApp?: Application) => {
      if (newApp && selectedGuide) {
        void navigate(`/applications/${newApp.id}/guide/${selectedGuide.id}`, { replace: true });
        return;
      }
      setShowCreateAppForm(false);
      setSelectedGuide(undefined);
    },
    [navigate, selectedGuide]
  );

  const onClickApiGuide = useCallback((data: SelectedGuide) => {
    setShowCreateApiForm(true);
    setSelectedGuide(data);
  }, []);

  const onCloseCreateApiForm = useCallback(
    (newResource?: Resource) => {
      if (newResource && selectedGuide) {
        void navigate(`/api-resources/${newResource.id}/guide/${selectedGuide.id}`, {
          replace: true,
        });
        return;
      }
      setShowCreateApiForm(false);
      setSelectedGuide(undefined);
    },
    [navigate, selectedGuide]
  );

  const shouldShowConvertToProductionCard = useMemo(() => {
    if (
      !isCloud ||
      !isDevTenant ||
      !currentTenant ||
      isDevOnlyRegion(currentTenant.regionName) ||
      !canManageTenant
    ) {
      return false;
    }

    const daysSinceCreation = dayjs().diff(dayjs(currentTenant.createdAt), 'day');

    return daysSinceCreation >= convertToProductionThresholdDays;
  }, [isDevTenant, currentTenant, canManageTenant]);

  const shouldShowOssCloudUpsell = !isCloud;
  const shouldShowOssCloudBanner =
    shouldShowOssCloudUpsell &&
    isUserPreferencesLoaded &&
    !userPreferences.ossGetStartedCloudUpsellDismissed;

  const persistOssCloudBannerDismissal = useCallback(async () => {
    try {
      await updateUserPreferences({ ossGetStartedCloudUpsellDismissed: true });
    } catch (error: unknown) {
      void error;
    }
  }, [updateUserPreferences]);

  const onDismissOssCloudBanner = useCallback(() => {
    void persistOssCloudBannerDismissal();
  }, [persistOssCloudBannerDismissal]);

  return (
    <div className={styles.container}>
      <PageMeta titleKey="get_started.page_title" />
      <div className={styles.header}>
        <div className={styles.title}>{t('get_started.title')}</div>
        <div className={styles.subtitle}>{t('get_started.subtitle')}</div>
      </div>
      {shouldShowConvertToProductionCard && <ConvertToProductionCard />}
      {shouldShowOssCloudUpsell && (
        <OssCloudUpsell
          isBannerVisible={shouldShowOssCloudBanner}
          onDismissBanner={onDismissOssCloudBanner}
        />
      )}
      <Card className={styles.card}>
        <div className={styles.title}>
          {t(`get_started.develop.title${isCloud ? '_cloud' : ''}`)}
        </div>
        <GuideCardGroup
          ref={containerRef}
          hasCardBorder
          hasCardButton
          guides={featuredAppGuides}
          onClickGuide={onClickAppGuide}
        />
        {selectedGuide?.metadata.target !== 'API' &&
          selectedGuide?.metadata.target !== ApplicationType.Protected &&
          showCreateAppForm && (
            <ApplicationCreation
              defaultCreateType={selectedGuide?.metadata.target}
              defaultCreateFrameworkName={selectedGuide?.metadata.name}
              onCompleted={onAppCreationCompleted}
            />
          )}
        {selectedGuide?.metadata.target === ApplicationType.Protected && showCreateAppForm && (
          <ProtectedAppModal
            onClose={() => {
              setShowCreateAppForm(false);
              setSelectedGuide(undefined);
            }}
          />
        )}
        <div className={styles.developActions}>
          {!isReadOnly && (
            <TextLink to="/applications/create">{t('get_started.view_all')}</TextLink>
          )}
          {isCloud && (
            <Tag variant="plain" className={styles.mcpTag}>
              <TextLink
                isTrailingIcon
                className={styles.mcpLink}
                href={getDocumentationUrl('/logto-cloud/logto-mcp-server')}
                icon={<ExternalLinkIcon className={styles.mcpLinkIcon} />}
                targetBlank="noopener"
              >
                {t('get_started.develop.try_mcp')}
              </TextLink>
            </Tag>
          )}
        </div>
      </Card>
      <Card className={styles.card}>
        <div className={styles.title}>{t('get_started.customize.title')}</div>
        <div className={styles.borderBox}>
          <div className={styles.rowWrapper}>
            <div className={styles.icon}>
              <PreviewIcon />
            </div>
            <div className={styles.columnWrapper}>
              <div className={styles.title}>{t('get_started.customize.preview.title')}</div>
              <div className={styles.subtitle}>{t('get_started.customize.preview.subtitle')}</div>
            </div>
          </div>
          <Spacer />
          <div className={classNames(styles.rowWrapper, styles.buttons)}>
            <LinkButton
              title="get_started.customize.continue_customizing"
              href="/sign-in-experience"
            />
            <DemoAppEntry>
              {(isDemoDisabled) =>
                isDemoDisabled || !tenantEndpoint ? (
                  <Button disabled title="get_started.customize.try_now" />
                ) : (
                  <LinkButton
                    title="get_started.customize.try_now"
                    href={new URL('/demo-app', tenantEndpoint).href}
                    targetBlank="noopener"
                  />
                )
              }
            </DemoAppEntry>
          </div>
        </div>
        <div className={styles.borderBox}>
          <div className={styles.rowWrapper}>
            <div className={styles.icon}>
              <SocialIcon />
            </div>
            <div className={styles.columnWrapper}>
              <div className={styles.title}>{t('get_started.customize.connector.title')}</div>
              <div className={styles.subtitle}>{t('get_started.customize.connector.subtitle')}</div>
            </div>
          </div>
          <Spacer />
          {!isReadOnly && (
            <LinkButton
              title="get_started.customize.add_more"
              href={`/connectors/${ConnectorsTabs.Social}`}
            />
          )}
        </div>
      </Card>
      <Card className={styles.card}>
        <div className={styles.title}>{t('get_started.secure.title')}</div>
        <GuideCardGroup
          ref={containerRef}
          hasCardBorder
          hasCardButton
          guides={apiGuideMetadata}
          onClickGuide={onClickApiGuide}
        />
        {showCreateApiForm && <CreateApiForm onClose={onCloseCreateApiForm} />}
        {!isReadOnly && <TextLink to="/api-resources/create">{t('get_started.view_all')}</TextLink>}
      </Card>
      <Card className={styles.card}>
        <div className={styles.title}>{t('get_started.manage.title')}</div>
        <div className={styles.borderBox}>
          <div className={styles.rowWrapper}>
            <div className={styles.icon}>
              <RbacIcon />
            </div>
            <div className={styles.columnWrapper}>
              <div className={styles.title}>{t('get_started.manage.rbac.title')}</div>
              <div className={styles.subtitle}>{t('get_started.manage.rbac.subtitle')}</div>
            </div>
          </div>
          <Spacer />
          {!isReadOnly && <LinkButton title="get_started.manage.create_roles" href="/roles" />}
        </div>
      </Card>
    </div>
  );
}

export default GetStarted;
