import { OrganizationInvitationStatus } from '@logto/schemas';
import { condArray, conditional } from '@silverhand/essentials';
import { format } from 'date-fns';
import { useContext, useState } from 'react';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';

import Delete from '@/assets/icons/delete.svg?react';
import Invite from '@/assets/icons/invitation.svg?react';
import Plus from '@/assets/icons/plus.svg?react';
import Redo from '@/assets/icons/redo.svg?react';
import UsersEmptyDark from '@/assets/images/users-empty-dark.svg?react';
import UsersEmpty from '@/assets/images/users-empty.svg?react';
import type { InvitationResponse, TenantInvitationResponse } from '@/cloud/types/router';
import ActionsButton, { type ActionItem } from '@/components/ActionsButton';
import Breakable from '@/components/Breakable';
import { RoleOption } from '@/components/OrganizationRolesSelect';
import { isCloud } from '@/consts/env';
import { SubscriptionDataContext } from '@/contexts/SubscriptionDataProvider';
import Button from '@/ds-components/Button';
import Table from '@/ds-components/Table';
import TablePlaceholder from '@/ds-components/Table/TablePlaceholder';
import Tag, { type Props as TagProps } from '@/ds-components/Tag';
import { type RequestError } from '@/hooks/use-api';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';

import InviteMemberModal from '../InviteMemberModal';
import useTenantMembersApi from '../use-tenant-members-api';
import { getTenantRolePhrase } from '../utils';

const convertInvitationStatusToTagStatus = (
  status: OrganizationInvitationStatus
): TagProps['status'] => {
  switch (status) {
    case OrganizationInvitationStatus.Pending: {
      return 'alert';
    }
    case OrganizationInvitationStatus.Accepted: {
      return 'success';
    }
    case OrganizationInvitationStatus.Revoked: {
      return 'error';
    }
    default: {
      return 'info';
    }
  }
};

function Invitations() {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console.tenant_members' });
  const { invitationsKey, getInvitations, resendInvitation, revokeInvitation, deleteInvitation } =
    useTenantMembersApi();
  const {
    access: { canInviteMember, canRemoveMember },
  } = useCurrentTenantScopes();
  const { mutateSubscriptionQuotaAndUsages } = useContext(SubscriptionDataContext);
  const { data, error, isLoading, mutate } = useSWR<TenantInvitationResponse[], RequestError>(
    invitationsKey,
    getInvitations
  );

  const [showInviteModal, setShowInviteModal] = useState(false);

  const handleRevoke = async (invitationId: string) => {
    await revokeInvitation(invitationId);
    mutateSubscriptionQuotaAndUsages();
    void mutate();
    toast.success(t('messages.invitation_revoked'));
  };

  const handleDelete = async (invitationId: string) => {
    await deleteInvitation(invitationId);
    mutateSubscriptionQuotaAndUsages();
    void mutate();
    toast.success(t('messages.invitation_deleted'));
  };

  return (
    <>
      <Table
        isRowHoverEffectDisabled
        placeholder={
          <TablePlaceholder
            image={<UsersEmpty />}
            imageDark={<UsersEmptyDark />}
            title="tenant_members.invitation_empty_placeholder.title"
            description={
              isCloud
                ? 'tenant_members.invitation_empty_placeholder.description'
                : 'tenant_members.invite_modal.subtitle_oss'
            }
            action={conditional(
              canInviteMember && (
                <Button
                  title="tenant_members.invite_members"
                  type="primary"
                  size="large"
                  icon={<Plus />}
                  onClick={() => {
                    setShowInviteModal(true);
                  }}
                />
              )
            )}
          />
        }
        isLoading={isLoading}
        errorMessage={error?.toString()}
        rowGroups={[{ key: 'data', data }]}
        columns={[
          {
            dataIndex: 'user',
            colSpan: isCloud ? 2 : 4,
            title: t('user'),
            render: ({ invitee }) => <Breakable>{invitee}</Breakable>,
          },
          ...condArray(
            isCloud && {
              dataIndex: 'roles',
              colSpan: 2,
              title: t('roles'),
              render: ({ organizationRoles }: TenantInvitationResponse) => {
                if (organizationRoles.length === 0) {
                  return '-';
                }

                return organizationRoles.map(({ id }) => (
                  <Tag key={id} variant="cell">
                    <RoleOption value={id} title={t(getTenantRolePhrase(id))} />
                  </Tag>
                ));
              },
            }
          ),
          {
            dataIndex: 'status',
            colSpan: 2,
            title: t('invitation_status'),
            render: ({ status }) => (
              <Tag type="state" status={convertInvitationStatusToTagStatus(status)}>
                {status}
              </Tag>
            ),
          },
          {
            dataIndex: 'inviter',
            colSpan: 3,
            title: t('inviter'),
            render: ({ inviterName }) => <Breakable>{inviterName ?? '-'}</Breakable>,
          },
          {
            dataIndex: 'expiresAt',
            colSpan: 2,
            title: t('expiration_date'),
            render: ({ expiresAt }) => <span>{format(expiresAt, 'MMM do, yyyy')}</span>,
          },
          ...condArray(
            (canInviteMember || canRemoveMember) && [
              {
                dataIndex: 'actions',
                title: null,
                render: ({ id, status }: InvitationResponse) => (
                  <ActionsButton
                    items={condArray<ActionItem>(
                      status === OrganizationInvitationStatus.Pending &&
                        canInviteMember && {
                          key: 'resend',
                          icon: <Invite />,
                          label: 'tenant_members.menu_options.resend_invite',
                          onClick: async () => {
                            await resendInvitation(id);
                            toast.success(t('messages.invitation_sent'));
                          },
                        },
                      status === OrganizationInvitationStatus.Pending &&
                        canRemoveMember && {
                          key: 'revoke',
                          icon: <Redo />,
                          type: 'danger',
                          label: 'tenant_members.menu_options.revoke',
                          confirmation: {
                            content: 'tenant_members.revoke_invitation_confirm',
                            confirmButtonText: 'general.confirm',
                          },
                          onClick: async () => {
                            await handleRevoke(id);
                          },
                        },
                      status !== OrganizationInvitationStatus.Pending &&
                        canRemoveMember && {
                          key: 'delete',
                          icon: <Delete />,
                          type: 'danger',
                          label: 'tenant_members.menu_options.delete_invitation_record',
                          confirmation: {
                            content: 'tenant_members.delete_invitation_confirm',
                            confirmButtonText: 'general.delete',
                          },
                          onClick: async () => {
                            await handleDelete(id);
                          },
                        }
                    )}
                  />
                ),
              },
            ]
          ),
        ]}
        rowIndexKey="id"
      />
      {canInviteMember && (
        <InviteMemberModal
          isOpen={showInviteModal}
          onClose={() => {
            setShowInviteModal(false);
            void mutate();
          }}
        />
      )}
    </>
  );
}

export default Invitations;
