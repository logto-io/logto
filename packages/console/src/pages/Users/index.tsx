import type { User } from '@logto/schemas';
import { conditional } from '@silverhand/essentials';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import useSWR from 'swr';

import Plus from '@/assets/icons/plus.svg?react';
import UsersEmptyDark from '@/assets/images/users-empty-dark.svg?react';
import UsersEmpty from '@/assets/images/users-empty.svg?react';
import ApplicationName from '@/components/ApplicationName';
import ClientIdentifier from '@/components/ClientIdentifier';
import { LocaleDate } from '@/components/DateTime';
import EmptyDataPlaceholder from '@/components/EmptyDataPlaceholder';
import ItemPreview from '@/components/ItemPreview';
import PageMeta from '@/components/PageMeta';
import UserAvatar from '@/components/UserAvatar';
import { defaultPageSize, userManagement } from '@/consts';
import { UserDetailsTabs } from '@/consts/page-tabs';
import Button from '@/ds-components/Button';
import CardTitle from '@/ds-components/CardTitle';
import Search from '@/ds-components/Search';
import Table from '@/ds-components/Table';
import TablePlaceholder from '@/ds-components/Table/TablePlaceholder';
import Tag from '@/ds-components/Tag';
import type { RequestError } from '@/hooks/use-api';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';
import useSearchParametersWatcher from '@/hooks/use-search-parameters-watcher';
import useTenantPathname from '@/hooks/use-tenant-pathname';
import pageLayout from '@/scss/page-layout.module.scss';
import { buildUrl, formatSearchKeyword } from '@/utils/url';
import { getUserTitle, getUserSubtitle } from '@/utils/user';

import CreateForm from './components/CreateForm';
import DevTenantDataRetentionNotice from './components/DevTenantDataRetentionNotice';
import SuspendedTag from './components/SuspendedTag';
import styles from './index.module.scss';
import useDevRetainedUsers, { retainedUserLimit } from './use-dev-retained-users';

const pageSize = defaultPageSize;
const usersPathname = '/users';
const createUserPathname = `${usersPathname}/create`;
const buildDetailsPathname = (id: string) => `${usersPathname}/${id}/${UserDetailsTabs.Settings}`;

function Users() {
  const { search } = useLocation();
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });

  const [{ page, keyword }, updateSearchParameters] = useSearchParametersWatcher({
    page: 1,
    keyword: '',
  });

  const url = buildUrl('api/users', {
    page: String(page),
    page_size: String(pageSize),
    ...conditional(keyword && { search: formatSearchKeyword(keyword) }),
  });

  const { data, error: usersError, mutate } = useSWR<[User[], number], RequestError>(url);
  const retention = useDevRetainedUsers();
  const error: RequestError | undefined = usersError ?? retention.error;
  const isLoading = (!data && !usersError) || retention.isLoading;
  const { navigate, match } = useTenantPathname();
  const {
    access: { isReadOnly },
  } = useCurrentTenantScopes();
  const [users, totalCount] = retention.error ? [] : (data ?? []);
  const isCreating = match(createUserPathname);

  return (
    <div className={pageLayout.container}>
      <PageMeta titleKey="users.page_title" />
      <div className={pageLayout.headline}>
        <CardTitle
          title="users.title"
          subtitle="users.subtitle"
          learnMoreLink={{ href: userManagement }}
        />
        {!isReadOnly && (
          <Button
            icon={<Plus />}
            type="primary"
            size="large"
            title="users.create"
            onClick={() => {
              void navigate({
                pathname: createUserPathname,
                search,
              });
            }}
          />
        )}
      </div>
      <DevTenantDataRetentionNotice />
      <Table
        className={pageLayout.table}
        rowGroups={[{ key: 'users', data: users }]}
        rowIndexKey="id"
        isLoading={isLoading}
        errorMessage={error?.body?.message ?? error?.message}
        columns={[
          {
            title: t('users.user_name'),
            dataIndex: 'name',
            colSpan: 6,
            render: (user) => {
              const { id, isSuspended } = user;

              return (
                <ItemPreview
                  title={getUserTitle(user)}
                  subtitle={getUserSubtitle(user)}
                  icon={<UserAvatar size="large" user={user} />}
                  to={buildDetailsPathname(id)}
                  suffix={
                    <>
                      {isSuspended && <SuspendedTag />}
                      {retention.userIds?.includes(id) && (
                        <Tag>{t('users.retention.retained')}</Tag>
                      )}
                    </>
                  }
                />
              );
            },
          },
          {
            title: t('users.application_name'),
            dataIndex: 'app',
            colSpan: 5,
            render: ({ applicationId, cimdClientId }) => {
              /**
               * A CIMD-first user has no `applicationId`; its origin client lives in the
               * additive `cimdClientId` field (LOG-14005) — shown as the raw identifier.
               */
              if (cimdClientId) {
                return <ClientIdentifier value={cimdClientId} />;
              }

              return applicationId ? (
                <ApplicationName applicationId={applicationId} />
              ) : (
                <div>-</div>
              );
            },
          },
          {
            title: t('users.latest_sign_in'),
            dataIndex: 'lastSignInAt',
            colSpan: 5,
            render: ({ lastSignInAt }) => <LocaleDate>{lastSignInAt}</LocaleDate>,
          },
        ]}
        toolbar={{
          start: (
            <Search
              placeholder={t('users.search')}
              defaultValue={keyword}
              isClearable={Boolean(keyword)}
              onSearch={(keyword) => {
                updateSearchParameters({ keyword, page: 1 });
              }}
              onClearSearch={() => {
                updateSearchParameters({ keyword: '', page: 1 });
              }}
            />
          ),
          end: !isLoading && !error && retention.userIds && (
            <span className={styles.retainedCount}>
              {t('users.retention.counter', {
                total: retention.userIds.length,
                limit: retainedUserLimit,
              })}
            </span>
          ),
        }}
        placeholder={
          keyword ? (
            <EmptyDataPlaceholder />
          ) : (
            <TablePlaceholder
              image={<UsersEmpty />}
              imageDark={<UsersEmptyDark />}
              title="users.placeholder_title"
              description="users.placeholder_description"
              action={
                !isReadOnly && (
                  <Button
                    title="users.create"
                    type="primary"
                    size="large"
                    icon={<Plus />}
                    onClick={() => {
                      void navigate({
                        pathname: createUserPathname,
                        search,
                      });
                    }}
                  />
                )
              }
            />
          )
        }
        rowClickHandler={({ id }) => {
          void navigate(buildDetailsPathname(id));
        }}
        pagination={{
          page,
          pageSize,
          totalCount,
          onChange: (page, options) => {
            updateSearchParameters({ page }, options);
          },
        }}
        onRetry={() => {
          if (usersError) {
            void mutate(undefined, true);
          }
          if (retention.error) {
            void retention.retry();
          }
        }}
      />
      {isCreating && !isReadOnly && (
        <CreateForm
          onClose={() => {
            void navigate({
              pathname: usersPathname,
              search,
            });
          }}
          onCreate={() => {
            void mutate();
          }}
        />
      )}
    </div>
  );
}

export default Users;
