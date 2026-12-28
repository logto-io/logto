import type { LogResponse, ApplicationResponse } from '@logto/schemas';
import { LogResult, ApplicationType } from '@logto/schemas';
import { conditional } from '@silverhand/essentials';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';

import ApplicationName from '@/components/ApplicationName';
import ClientIdentifier from '@/components/ClientIdentifier';
import UserName from '@/components/UserName';
import { auditLogEventTitle, defaultPageSize } from '@/consts';
import Table from '@/ds-components/Table';
import type { Column } from '@/ds-components/Table/types';
import type { RequestError } from '@/hooks/use-api';
import useSearchParametersWatcher from '@/hooks/use-search-parameters-watcher';
import useTenantPathname from '@/hooks/use-tenant-pathname';
import { buildUrl } from '@/utils/url';

import EmptyDataPlaceholder from '../EmptyDataPlaceholder';

import ApplicationSelector from './components/ApplicationSelector';
import EventName from './components/EventName';
import EventSelector from './components/EventSelector';
import TimeRangePicker from './components/TimeRangePicker';
import { defaultPresetRange } from './components/TimeRangePicker/preset';
import useAuditLogTimeWindow from './components/TimeRangePicker/use-audit-log-time-window';
import styles from './index.module.scss';

const auditLogEventOptions = Object.entries(auditLogEventTitle).map(([value, title]) => ({
  value,
  title,
}));

type Props = {
  readonly applicationId?: string;
  readonly userId?: string;
  readonly className?: string;
};

function AuditLogTable({ applicationId, userId, className }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const pageSize = defaultPageSize;

  // URL values are untyped; validated downstream via `isPresetRange`.
  const initialRange: string = defaultPresetRange;
  const [
    { page, event, applicationId: applicationIdFromSearch, range, start_time, end_time },
    updateSearchParameters,
  ] = useSearchParametersWatcher({
    page: 1,
    event: '',
    range: initialRange,
    start_time: '',
    end_time: '',
    // If `applicationId` not specified when init this component, then search parameter of `applicationId` can be accepted.
    ...conditional(!applicationId && { applicationId: '' }),
  });

  // TODO: LOG-7135, revisit this fallback logic and see whether this should be done outside of this component.
  // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
  const searchApplicationId = applicationId || applicationIdFromSearch;
  const { data: specifiedApplication } = useSWR<ApplicationResponse>(
    applicationId && `api/applications/${applicationId}`
  );

  const {
    startTime,
    endTime,
    pickerRangeValue,
    customStartDate,
    customEndDate,
    handleRangeChange,
    handleCustomDatesChange,
  } = useAuditLogTimeWindow({
    range,
    startTimeRaw: start_time,
    endTimeRaw: end_time,
    updateSearchParameters,
  });

  const url = buildUrl('api/logs', {
    page: String(page),
    page_size: String(pageSize),
    enableCap: 'true',
    ...conditional(event && { logKey: event }),
    ...conditional(searchApplicationId && { applicationId: searchApplicationId }),
    ...conditional(userId && { userId }),
    ...conditional(startTime !== undefined && { start_time: String(startTime) }),
    ...conditional(endTime !== undefined && { end_time: String(endTime) }),
  });

  const { data, error, mutate } = useSWR<[LogResponse[], number, boolean], RequestError>(url);
  const isLoading = !data && !error;
  const { navigate } = useTenantPathname();
  const [logs, totalCount, isTotalCountCapped] = data ?? [];
  const isUserColumnVisible =
    !userId && specifiedApplication?.type !== ApplicationType.MachineToMachine;

  const eventColumn: Column<LogResponse> = {
    title: t('logs.event'),
    dataIndex: 'event',
    colSpan: isUserColumnVisible ? 5 : 6,
    render: ({ key, payload }) => (
      <EventName
        eventKey={key}
        isSuccess={payload.result === LogResult.Success}
        payload={payload}
      />
    ),
  };

  const userColumn: Column<LogResponse> = {
    title: t('logs.user'),
    dataIndex: 'user',
    colSpan: 4,
    render: ({ payload: { userId } }) => (userId ? <UserName userId={userId} /> : <div>-</div>),
  };

  const applicationColumn: Column<LogResponse> = {
    title: t('logs.application'),
    dataIndex: 'application',
    colSpan: isUserColumnVisible ? 4 : 5,
    render: ({ payload: { applicationId, cimdClientId } }) => {
      /** Logs are forensic — show the raw CIMD client identifier, not a display name. */
      if (cimdClientId) {
        return <ClientIdentifier value={cimdClientId} />;
      }

      return applicationId ? <ApplicationName applicationId={applicationId} /> : <div>-</div>;
    },
  };

  const timeColumn: Column<LogResponse> = {
    title: t('logs.time'),
    dataIndex: 'time',
    colSpan: isUserColumnVisible ? 3 : 5,
    render: ({ createdAt }) => new Date(createdAt).toLocaleString(),
  };

  const columns: Array<Column<LogResponse>> = [
    eventColumn,
    conditional(isUserColumnVisible && userColumn),
    applicationColumn,
    timeColumn,
    // eslint-disable-next-line unicorn/prefer-native-coercion-functions
  ].filter((column): column is Column<LogResponse> => Boolean(column));

  return (
    <Table
      className={className}
      rowGroups={[{ key: 'logs', data: logs }]}
      rowIndexKey="id"
      columns={columns}
      rowClickHandler={({ id }) => {
        void navigate(id);
      }}
      toolbar={{
        className: styles.filter,
        end: (
          <>
            <div className={styles.title}>{t('logs.filter_by')}</div>
            <div className={styles.eventSelector}>
              <EventSelector
                value={event}
                options={auditLogEventOptions}
                onChange={(event) => {
                  updateSearchParameters({ event, page: undefined });
                }}
              />
            </div>
            {!applicationId && (
              <div className={styles.applicationSelector}>
                <ApplicationSelector
                  value={applicationIdFromSearch}
                  onChange={(applicationIdFromSearch) => {
                    updateSearchParameters({
                      applicationId: applicationIdFromSearch,
                      page: undefined,
                    });
                  }}
                />
              </div>
            )}
            <div className={styles.timeRangePicker}>
              <TimeRangePicker
                value={pickerRangeValue}
                customStartDate={customStartDate}
                customEndDate={customEndDate}
                onChange={handleRangeChange}
                onCustomDatesChange={handleCustomDatesChange}
              />
            </div>
          </>
        ),
      }}
      placeholder={<EmptyDataPlaceholder />}
      pagination={{
        page,
        totalCount,
        isTotalCountCapped,
        pageSize,
        onChange: (page, options) => {
          updateSearchParameters({ page }, options);
        },
      }}
      isLoading={isLoading}
      errorMessage={error?.body?.message ?? error?.message}
      onRetry={async () => mutate(undefined, true)}
    />
  );
}

export default AuditLogTable;
