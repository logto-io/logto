import { ApplicationType, type Application } from '@logto/schemas';
import { type Nullable, joinPath, cond } from '@silverhand/essentials';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import useSWR from 'swr';

import { guides } from '@/assets/docs/guides';
import Plus from '@/assets/icons/plus.svg?react';
import ApplicationCreation from '@/components/ApplicationCreation';
import EmptyDataPlaceholder from '@/components/EmptyDataPlaceholder';
import { type SelectedGuide } from '@/components/Guide/GuideCard';
import ApplicationPreview from '@/components/ItemPreview/ApplicationPreview';
import LearnMore from '@/components/LearnMore';
import PageMeta from '@/components/PageMeta';
import { integrateLogto } from '@/consts';
import { isCloud } from '@/consts/env';
import Button from '@/ds-components/Button';
import CardTitle from '@/ds-components/CardTitle';
import DynamicT from '@/ds-components/DynamicT';
import TabNav, { TabNavItem } from '@/ds-components/TabNav';
import Table from '@/ds-components/Table';
import { type RequestError } from '@/hooks/use-api';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';
import useTenantPathname from '@/hooks/use-tenant-pathname';
import pageLayout from '@/scss/page-layout.module.scss';
import { dynamicAppGuideId, type ApplicationListRow } from '@/types/applications';
import { buildUrl } from '@/utils/url';

import ApplicationFilters from './components/ApplicationFilters';
import ApplicationId from './components/ApplicationId';
import EnableDynamicAppModal from './components/EnableDynamicAppModal';
import GuideLibrary from './components/GuideLibrary';
import GuideLibraryModal from './components/GuideLibraryModal';
import ProtectedAppModal from './components/ProtectedAppModal';
import SamlAppLimitNotice from './components/SamlAppLimitNotice';
import ThirdPartyAppGuideLibrary from './components/ThirdPartyAppGuideLibrary';
import ThirdPartyApplicationEmptyDataPlaceHolder from './components/ThirdPartyApplicationEmptyDataPlaceHolder';
import useApplicationsData from './hooks/use-application-data';
import styles from './index.module.scss';
import { getApplicationTabParameters } from './utils';

const tabs = Object.freeze({
  thirdPartyApplications: 'third-party-applications',
});

const applicationsPathname = '/applications';
const createApplicationPathname = `${applicationsPathname}/create`;
const buildDetailsPathname = (id: string) => `${applicationsPathname}/${id}`;
const samlApplicationsFetchUrl = buildUrl('api/applications', [
  ['page', '1'],
  ['page_size', '1'],
  ['isThirdParty', 'false'],
  ['types', ApplicationType.SAML],
]);

// Build the path with pagination query param for the tabs
const buildTabPathWithPagePagination = (
  page: number,
  { keyword, type }: { keyword: string; type?: ApplicationType },
  tab?: keyof typeof tabs
) => {
  const pathname = tab
    ? joinPath(applicationsPathname, tabs.thirdPartyApplications)
    : applicationsPathname;

  const parameters = getApplicationTabParameters({
    page,
    keyword,
    type,
    isCloud,
    isThirdPartyTab: tab === 'thirdPartyApplications',
  });
  return Object.keys(parameters).length > 0 ? buildUrl(pathname, parameters) : pathname;
};

const thirdPartyAppGuide = guides.find((guide) => guide.id === 'third-party-oidc');

/** The dynamic app row is not counted in `totalCount`, so both sources decide whether to show it. */
const hasListedApplications = (totalCount?: number, rows?: ApplicationListRow[]) =>
  Boolean(totalCount) || Boolean(rows?.length);

type Props = {
  readonly tab?: keyof typeof tabs;
};

// eslint-disable-next-line complexity -- page composes the list, tabs, guide library and creation modals
function Applications({ tab }: Props) {
  const {
    access: { isReadOnly },
  } = useCurrentTenantScopes();
  const { search } = useLocation();
  const { match, navigate } = useTenantPathname();
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });

  const isCreating = match(createApplicationPathname);
  /**
   * Selected guide from the guide library
   * - `undefined`: No guide is selected
   * - `null`: Create application without a framework guide
   * - `selectedGuide`: Create application with the selected guide
   */
  const [selectedGuide, setSelectedGuide] = useState<Nullable<SelectedGuide>>();

  const [isEnablingDynamicApp, setIsEnablingDynamicApp] = useState(false);

  const isThirdPartyTab = tab === 'thirdPartyApplications';
  const shouldFetchSamlApplicationsCount = !isCloud && !isThirdPartyTab;

  const {
    data,
    error,
    mutate,
    pagination,
    updatePagination,
    paginationRecords,
    keyword,
    types,
    type,
    isFiltered,
    updateFilters,
  } = useApplicationsData(isThirdPartyTab);
  const tabFilters = { keyword, type };

  const { data: samlApplicationsData } = useSWR<[Application[], number], RequestError>(
    shouldFetchSamlApplicationsCount ? samlApplicationsFetchUrl : null
  );

  const isLoading = !data && !error;
  const [applications, totalCount] = data ?? [];
  const showGuideLibrary = !error && !isFiltered && !isLoading && !applications?.length;
  const samlAppTotalCount = samlApplicationsData?.[1];

  const onAppCreationCompleted = useCallback(
    (newApp?: Application) => {
      if (newApp) {
        /**
         * Navigate to the application details page if no framework guide is selected or the selected guide is third party
         */
        if (selectedGuide === null || selectedGuide?.metadata.skipGuideAfterCreation) {
          void navigate(`/applications/${newApp.id}`, { replace: true });
          setSelectedGuide(undefined);
          return;
        }

        // Create application from the framework guide
        if (selectedGuide) {
          void navigate(`/applications/${newApp.id}/guide/${selectedGuide.id}`, { replace: true });
          setSelectedGuide(undefined);
          return;
        }
      }

      setSelectedGuide(undefined);
    },
    [navigate, selectedGuide]
  );

  /** The dynamic app card enables a tenant-level feature, it never creates an application. */
  const onSelectGuide = useCallback((guide?: Nullable<SelectedGuide>) => {
    if (guide?.id === dynamicAppGuideId) {
      setIsEnablingDynamicApp(true);
      return;
    }

    setSelectedGuide(guide);
  }, []);

  const onCreate = useCallback(() => {
    void navigate({
      pathname: createApplicationPathname,
      search,
    });
  }, [navigate, search]);

  const onCreateThirdParty = useCallback(() => {
    if (thirdPartyAppGuide) {
      setSelectedGuide({
        id: thirdPartyAppGuide.id,
        metadata: thirdPartyAppGuide.metadata,
      });
    }
  }, []);

  const tablePlaceholder = useMemo(() => {
    if (isThirdPartyTab && !isFiltered) {
      return <ThirdPartyApplicationEmptyDataPlaceHolder onCreateThirdParty={onCreateThirdParty} />;
    }
    return <EmptyDataPlaceholder />;
  }, [isThirdPartyTab, isFiltered, onCreateThirdParty]);

  return (
    <div className={pageLayout.container}>
      <PageMeta titleKey="applications.title" />
      <div className={pageLayout.headline}>
        <CardTitle
          title="applications.title"
          subtitle={
            <>
              <DynamicT forKey="applications.subtitle" />
              <LearnMore isRelativeDocUrl href={integrateLogto} />
            </>
          }
        />
        {!isReadOnly && (isFiltered || hasListedApplications(totalCount, applications)) && (
          <Button
            icon={<Plus />}
            type="primary"
            size="large"
            title="applications.create"
            onClick={onCreate}
          />
        )}
      </div>
      <TabNav className={styles.tabs}>
        <TabNavItem
          href={buildTabPathWithPagePagination(
            paginationRecords.firstPartyApplicationPage,
            tabFilters
          )}
          isActive={!tab}
        >
          {t('applications.tab.my_applications')}
        </TabNavItem>
        <TabNavItem
          href={buildTabPathWithPagePagination(
            paginationRecords.thirdPartyApplicationPage,
            tabFilters,
            'thirdPartyApplications'
          )}
          isActive={tab === 'thirdPartyApplications'}
        >
          {t('applications.tab.third_party_applications')}
        </TabNavItem>
      </TabNav>
      <SamlAppLimitNotice isThirdPartyTab={isThirdPartyTab} samlAppTotalCount={samlAppTotalCount} />

      {/* Guide library for my applications tab */}
      {showGuideLibrary && !isThirdPartyTab && (
        <div className={styles.guideLibraryContainer}>
          <CardTitle
            className={styles.title}
            title="guide.app.select_framework_or_tutorial"
            subtitle="guide.app.modal_subtitle"
          />
          <GuideLibrary
            hasCardBorder
            hasCardButton
            className={styles.library}
            onSelectGuide={onSelectGuide}
          />
        </div>
      )}
      {showGuideLibrary && isThirdPartyTab && (
        <ThirdPartyAppGuideLibrary onSelectGuide={onSelectGuide} />
      )}
      {!showGuideLibrary && (
        <Table
          isLoading={isLoading}
          className={pageLayout.table}
          rowGroups={[{ key: 'applications', data: applications }]}
          rowIndexKey="id"
          errorMessage={error?.body?.message ?? error?.message}
          placeholder={tablePlaceholder}
          toolbar={{
            start: (
              <ApplicationFilters
                keyword={keyword}
                types={types}
                type={type}
                onChange={updateFilters}
              />
            ),
          }}
          columns={[
            {
              title: t('applications.application_name'),
              dataIndex: 'name',
              colSpan: 6,
              render: (data) => <ApplicationPreview data={data} />,
            },
            {
              title: t('applications.app_id'),
              dataIndex: 'id',
              colSpan: 10,
              render: (data) => <ApplicationId data={data} />,
            },
          ]}
          rowClickHandler={({ id }) => {
            void navigate(buildDetailsPathname(id));
          }}
          pagination={{
            ...pagination,
            totalCount,
            onChange: updatePagination,
          }}
          onRetry={async () => mutate(undefined, true)}
        />
      )}
      <GuideLibraryModal
        isOpen={isCreating && !isReadOnly}
        onClose={() => {
          void navigate(-1);
        }}
        onSelectGuide={onSelectGuide}
      />
      {isEnablingDynamicApp && (
        <EnableDynamicAppModal
          onClose={() => {
            setIsEnablingDynamicApp(false);
          }}
        />
      )}
      {selectedGuide !== undefined && (
        <ApplicationCreation
          defaultCreateType={cond(
            selectedGuide?.metadata.target !== 'API' && selectedGuide?.metadata.target
          )}
          defaultCreateFrameworkName={selectedGuide?.metadata.name ?? undefined}
          isDefaultCreateThirdParty={selectedGuide?.metadata.isThirdParty ?? undefined}
          isDefaultCreateDeviceFlow={selectedGuide?.id === 'native-device-flow'}
          onCompleted={onAppCreationCompleted}
        />
      )}
      {selectedGuide?.metadata.target === ApplicationType.Protected && (
        <ProtectedAppModal
          onClose={() => {
            setSelectedGuide(undefined);
          }}
        />
      )}
    </div>
  );
}

export default Applications;
