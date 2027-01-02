import { type User } from '@logto/schemas';
import { conditional } from '@silverhand/essentials';
import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { useOutletContext } from 'react-router-dom';
import useSWR from 'swr';

import Plus from '@/assets/icons/plus.svg?react';
import ActionsButton from '@/components/ActionsButton';
import ApplicationName from '@/components/ApplicationName';
import ClientIdentifier from '@/components/ClientIdentifier';
import { LocaleDate } from '@/components/DateTime';
import EmptyDataPlaceholder from '@/components/EmptyDataPlaceholder';
import UserPreview from '@/components/ItemPreview/UserPreview';
import { defaultPageSize } from '@/consts';
import Button from '@/ds-components/Button';
import Search from '@/ds-components/Search';
import Table from '@/ds-components/Table';
import type { RequestError } from '@/hooks/use-api';
import useApi from '@/hooks/use-api';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';
import useSearchParametersWatcher from '@/hooks/use-search-parameters-watcher';
import AssignRoleModal from '@/pages/Roles/components/AssignRoleModal';
import { buildUrl, formatSearchKeyword } from '@/utils/url';

import type { RoleDetailsOutletContext } from '../types';

import styles from './index.module.scss';

const pageSize = defaultPageSize;

function RoleUsers() {
  const {
    access: { isReadOnly },
  } = useCurrentTenantScopes();
  const { role } = useOutletContext<RoleDetailsOutletContext>();

  const { id: roleId } = role;

  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });

  const [{ page, keyword }, updateSearchParameters] = useSearchParametersWatcher({
    page: 1,
    keyword: '',
  });

  const { data, error, mutate } = useSWR<[User[], number], RequestError>(
    roleId &&
      buildUrl(`api/roles/${roleId}/users`, {
        page: String(page),
        page_size: String(pageSize),
        ...conditional(keyword && { search: formatSearchKeyword(keyword) }),
      })
  );

  const isLoading = !data && !error;

  const [users, totalCount] = data ?? [];

  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);

  const api = useApi();

  const handleDelete = async (user: User) => {
    await api.delete(`api/roles/${roleId}/users/${user.id}`);
    toast.success(t('role_details.users.deleted', { name: user.name }));
    await mutate();
  };

  return (
    <>
      <Table
        className={styles.usersTable}
        isLoading={isLoading}
        rowGroups={[{ key: 'users', data: users }]}
        rowIndexKey="id"
        columns={[
          {
            title: t('role_details.users.name_column'),
            dataIndex: 'name',
            colSpan: 5,
            render: (user) => <UserPreview user={user} />,
          },
          {
            title: t('role_details.users.app_column'),
            dataIndex: 'app',
            colSpan: 5,
            render: ({ applicationId, cimdClientId }) => {
              /** A CIMD-first user has no `applicationId` — see the users list column. */
              if (cimdClientId) {
                return <ClientIdentifier value={cimdClientId} />;
              }

              return applicationId ? <ApplicationName applicationId={applicationId} /> : '-';
            },
          },
          {
            title: t('role_details.users.latest_sign_in_column'),
            dataIndex: 'latestSignIn',
            colSpan: 5,
            render: ({ lastSignInAt }) => <LocaleDate>{lastSignInAt}</LocaleDate>,
          },
          {
            title: null,
            dataIndex: 'actions',
            colSpan: 1,
            render: (user) => (
              <ActionsButton
                fieldName="role_details.users.name_column"
                deleteConfirmation="role_details.users.delete_description"
                textOverrides={{
                  delete: 'general.remove',
                  deleteConfirmation: 'general.remove',
                }}
                onDelete={async () => {
                  await handleDelete(user);
                }}
              />
            ),
          },
        ]}
        toolbar={{
          start: (
            <Search
              defaultValue={keyword}
              isClearable={Boolean(keyword)}
              placeholder={t('general.search_placeholder')}
              onSearch={(keyword) => {
                updateSearchParameters({ keyword, page: 1 });
              }}
              onClearSearch={() => {
                updateSearchParameters({ keyword: '', page: 1 });
              }}
            />
          ),
          end: !isReadOnly && (
            <Button
              title="role_details.users.assign_button"
              type="primary"
              size="large"
              icon={<Plus />}
              onClick={() => {
                setIsAssignModalOpen(true);
              }}
            />
          ),
        }}
        pagination={{
          page,
          pageSize,
          totalCount,
          onChange: (page, options) => {
            updateSearchParameters({ page }, options);
          },
        }}
        placeholder={<EmptyDataPlaceholder />}
      />
      {isAssignModalOpen && (
        <AssignRoleModal
          role={role}
          onClose={(success) => {
            if (success) {
              void mutate();
            }
            setIsAssignModalOpen(false);
          }}
        />
      )}
    </>
  );
}

export default RoleUsers;
