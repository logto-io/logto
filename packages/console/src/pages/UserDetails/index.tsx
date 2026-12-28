import type { UserProfileResponse, User } from '@logto/schemas';
import { conditionalArray } from '@silverhand/essentials';
import classNames from 'classnames';
import { HTTPError } from 'ky';
import { usePostHog } from 'posthog-js/react';
import { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Outlet, useLocation, useParams } from 'react-router-dom';
import useSWR from 'swr';

import Delete from '@/assets/icons/delete.svg?react';
import Forbidden from '@/assets/icons/forbidden.svg?react';
import Pin from '@/assets/icons/pin.svg?react';
import Shield from '@/assets/icons/shield.svg?react';
import Unlock from '@/assets/icons/unlock.svg?react';
import Unpin from '@/assets/icons/unpin.svg?react';
import DetailsPage from '@/components/DetailsPage';
import DetailsPageHeader, { type MenuItem } from '@/components/DetailsPage/DetailsPageHeader';
import PageMeta from '@/components/PageMeta';
import UserAvatar from '@/components/UserAvatar';
import { UserDetailsTabs } from '@/consts/page-tabs';
import ConfirmModal from '@/ds-components/ConfirmModal';
import DeleteConfirmModal from '@/ds-components/DeleteConfirmModal';
import DynamicT from '@/ds-components/DynamicT';
import TabNav, { TabNavItem } from '@/ds-components/TabNav';
import Tag from '@/ds-components/Tag';
import type { RequestError } from '@/hooks/use-api';
import useApi from '@/hooks/use-api';
import { useConfirmModal } from '@/hooks/use-confirm-modal';
import useTenantPathname from '@/hooks/use-tenant-pathname';
import { buildUrl } from '@/utils/url';
import { getUserTitle, getUserSubtitle } from '@/utils/user';

import SuspendedTag from '../Users/components/SuspendedTag';
import useDevRetainedUsers, {
  retainedUserLimit,
  retainedUsersPath,
} from '../Users/use-dev-retained-users';

import UnlockUserModal from './components/UnlockUserModal';
import styles from './index.module.scss';
import { type UserDetailsOutletContext } from './types';

function UserDetails() {
  const { pathname } = useLocation();
  const isPageHasTable =
    pathname.endsWith(UserDetailsTabs.Roles) || pathname.endsWith(UserDetailsTabs.Logs);
  const { id } = useParams();
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const [isDeleteFormOpen, setIsDeleteFormOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isToggleSuspendFormOpen, setIsToggleSuspendFormOpen] = useState(false);
  const [isUpdatingSuspendState, setIsUpdatingSuspendState] = useState(false);
  const [isUnlockUserFormOpen, setIsUnlockUserFormOpen] = useState(false);
  const [isUpdatingRetention, setIsUpdatingRetention] = useState(false);
  const { show } = useConfirmModal();
  const postHog = usePostHog();

  // Get user info with user's SSO identities in a single API call.
  const { data, error, isLoading, mutate } = useSWR<UserProfileResponse, RequestError>(
    id && buildUrl(`api/users/${id}`, { includeSsoIdentities: 'true' })
  );
  const retention = useDevRetainedUsers();
  const isRetained = data && retention.userIds?.includes(data.id);
  const isSuspendedUser = Boolean(data?.isSuspended);
  const api = useApi({ hideErrorToast: ['user.retention_limit_exceeded'] });
  const { navigate } = useTenantPathname();

  useEffect(() => {
    setIsDeleteFormOpen(false);
    setIsToggleSuspendFormOpen(false);
    setIsUnlockUserFormOpen(false);
  }, [pathname]);

  const onDelete = async () => {
    if (!data || isDeleting) {
      return;
    }

    setIsDeleting(true);

    try {
      await api.delete(`api/users/${data.id}`);
      if (isRetained) {
        void retention.mutate();
      }
      toast.success(t('user_details.deleted', { name: data.name }));
      void navigate('/users');
    } finally {
      setIsDeleting(false);
    }
  };

  const onToggleRetention = async () => {
    if (!data || !retention.userIds || isUpdatingRetention) {
      return;
    }

    if (isRetained) {
      const [confirmed] = await show({
        title: (
          <DynamicT
            forKey="users.retention.stop_title"
            interpolation={{ name: getUserTitle(data) }}
          />
        ),
        ModalContent: t('users.retention.stop_warning'),
        confirmButtonText: 'users.retention.stop',
      });
      if (!confirmed) {
        return;
      }
    }

    setIsUpdatingRetention(true);
    try {
      if (!(await retention.refreshLink())) {
        toast.error(t('users.retention.unlinked'));
        return;
      }

      await (isRetained
        ? api.delete(`${retainedUsersPath}/${data.id}`)
        : api.post(retainedUsersPath, { json: { userId: data.id } }));

      const updated = await retention.mutate();
      if (!updated) {
        toast.error(t('users.retention.unlinked'));
        return;
      }
      // SWR can return the previous list when the refresh fails.
      if (updated.userIds.includes(data.id) === isRetained) {
        return;
      }

      postHog.capture(isRetained ? 'console:dev_user_unretained' : 'console:dev_user_retained');
      toast.success(t(isRetained ? 'users.retention.stopped' : 'users.retention.saved'));
    } catch (error: unknown) {
      if (!(error instanceof HTTPError)) {
        toast.error(t('errors.unexpected_error'));
      } else if (error.response.status === 409) {
        toast.error(t('users.retention.limit_reached', { limit: retainedUserLimit }));
        await retention.mutate();
      }
    } finally {
      setIsUpdatingRetention(false);
    }
  };

  const onToggleSuspendState = async () => {
    if (!data || isUpdatingSuspendState) {
      return;
    }

    setIsUpdatingSuspendState(true);

    try {
      const updatedUser = await api
        .patch(`api/users/${data.id}/is-suspended`, { json: { isSuspended: !isSuspendedUser } })
        .json<User>();
      void mutate(updatedUser);
      setIsToggleSuspendFormOpen(false);
      toast.success(
        t(updatedUser.isSuspended ? 'user_details.user_suspended' : 'user_details.user_reactivated')
      );
    } finally {
      setIsUpdatingSuspendState(false);
    }
  };

  return (
    <DetailsPage
      backLink="/users"
      backLinkTitle="user_details.back_to_users"
      isLoading={isLoading || retention.isLoading}
      error={error ?? retention.error}
      className={classNames(isPageHasTable && styles.resourceLayout)}
      onRetry={() => {
        if (error) {
          void mutate();
        }
        if (retention.error) {
          void retention.retry();
        }
      }}
    >
      <PageMeta titleKey="user_details.page_title" />
      {data && (
        <>
          <DetailsPageHeader
            icon={<UserAvatar user={data} size="xlarge" />}
            title={getUserTitle(data)}
            subtitle={getUserSubtitle(data)}
            primaryTag={
              (isSuspendedUser || isRetained) && (
                <>
                  {isSuspendedUser && <SuspendedTag />}
                  {isRetained && <Tag>{t('users.retention.retained')}</Tag>}
                </>
              )
            }
            identifier={{ name: 'User ID', value: data.id }}
            actionMenuItems={conditionalArray<MenuItem>(
              retention.userIds && {
                title: isRetained ? 'users.retention.stop' : 'users.retention.retain',
                icon: isRetained ? <Unpin /> : <Pin />,
                isDisabled: isUpdatingRetention,
                onClick: onToggleRetention,
              },
              {
                title: 'user_details.unlock_user',
                icon: <Unlock className={styles.unlockIcon} />,
                onClick: () => {
                  setIsUnlockUserFormOpen(true);
                },
              },
              {
                title: isSuspendedUser
                  ? 'user_details.reactivate_user'
                  : 'user_details.suspend_user',
                icon: isSuspendedUser ? <Shield /> : <Forbidden />,
                onClick: () => {
                  setIsToggleSuspendFormOpen(true);
                },
              },
              {
                title: 'general.delete',
                type: 'danger',
                icon: <Delete />,
                onClick: () => {
                  setIsDeleteFormOpen(true);
                },
              }
            )}
          />
          <DeleteConfirmModal
            isOpen={isDeleteFormOpen}
            isLoading={isDeleting}
            onCancel={() => {
              setIsDeleteFormOpen(false);
            }}
            onConfirm={onDelete}
          >
            <div>{t('user_details.delete_description')}</div>
          </DeleteConfirmModal>
          <ConfirmModal
            isOpen={isToggleSuspendFormOpen}
            isLoading={isUpdatingSuspendState}
            confirmButtonText={
              isSuspendedUser ? 'user_details.reactivate_action' : 'user_details.suspend_action'
            }
            onCancel={() => {
              setIsToggleSuspendFormOpen(false);
            }}
            onConfirm={onToggleSuspendState}
          >
            {t(
              isSuspendedUser
                ? 'user_details.reactivate_user_reminder'
                : 'user_details.suspend_user_reminder'
            )}
          </ConfirmModal>
          <UnlockUserModal
            user={data}
            isOpen={isUnlockUserFormOpen}
            onClose={() => {
              setIsUnlockUserFormOpen(false);
            }}
          />
          <TabNav>
            <TabNavItem href={`/users/${data.id}/${UserDetailsTabs.Settings}`}>
              {t('user_details.tab_settings')}
            </TabNavItem>
            <TabNavItem href={`/users/${data.id}/${UserDetailsTabs.Roles}`}>
              {t('user_details.tab_roles')}
            </TabNavItem>
            <TabNavItem href={`/users/${data.id}/${UserDetailsTabs.Logs}`}>
              {t('user_details.tab_logs')}
            </TabNavItem>
            <TabNavItem href={`/users/${data.id}/${UserDetailsTabs.Organizations}`}>
              {t('user_details.tab_organizations')}
            </TabNavItem>
          </TabNav>
          <Outlet
            context={
              {
                user: data,
                isDeleting,
                onUserUpdated: (user) => {
                  void mutate(user);
                },
              } satisfies UserDetailsOutletContext
            }
          />
        </>
      )}
    </DetailsPage>
  );
}

export default UserDetails;
