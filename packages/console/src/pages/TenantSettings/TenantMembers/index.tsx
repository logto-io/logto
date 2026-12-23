import classNames from 'classnames';
import { startTransition, useContext, useState } from 'react';
import { useSWRConfig } from 'swr';

import InvitationIcon from '@/assets/icons/invitation.svg?react';
import MembersIcon from '@/assets/icons/members.svg?react';
import PlusIcon from '@/assets/icons/plus.svg?react';
import SuspenseOutlet from '@/components/SuspenseOutlet';
import { TenantSettingsTabs } from '@/consts';
import { isCloud } from '@/consts/env';
import { SubscriptionDataContext } from '@/contexts/SubscriptionDataProvider';
import Button from '@/ds-components/Button';
import DynamicT from '@/ds-components/DynamicT';
import InlineNotification from '@/ds-components/InlineNotification';
import Spacer from '@/ds-components/Spacer';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';
import useTenantPathname from '@/hooks/use-tenant-pathname';
import { buildSelfHostedPlansUrl, ossUpsellEntries } from '@/utils/oss-upsell';

import InviteMemberModal from './InviteMemberModal';
import styles from './index.module.scss';
import useTenantMembersApi from './use-tenant-members-api';

function TenantMembers() {
  const { navigate, match } = useTenantPathname();
  const membersPath = `/tenant-settings/${TenantSettingsTabs.Members}`;
  const invitationsPath = `${membersPath}/invitations`;
  const { licenseQuota } = useContext(SubscriptionDataContext);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const {
    access: { canInviteMember, canRemoveMember },
  } = useCurrentTenantScopes();

  const isInvitationTab = match(invitationsPath);

  const { invitationsKey } = useTenantMembersApi();
  const { mutate } = useSWRConfig();

  return (
    <div className={styles.container}>
      {!isCloud && !licenseQuota.consoleCollaboration && (
        <InlineNotification
          action="tenants.members.self_hosted_card_action"
          href={buildSelfHostedPlansUrl(ossUpsellEntries.tenantSettingsMembersOssUpsell)}
        >
          <DynamicT forKey="tenants.members.self_hosted_card_description" />
        </InlineNotification>
      )}
      {(canInviteMember || (!isCloud && canRemoveMember)) && (
        <div className={styles.tabButtons}>
          <Button
            className={classNames(styles.button, !isInvitationTab && styles.active)}
            icon={<MembersIcon />}
            title="tenant_members.members"
            onClick={() => {
              void navigate(membersPath);
            }}
          />
          <Button
            className={classNames(styles.button, isInvitationTab && styles.active)}
            icon={<InvitationIcon />}
            title="tenant_members.invitations"
            onClick={() => {
              void navigate(invitationsPath);
            }}
          />
          <Spacer />
          {canInviteMember && (
            <Button
              type="primary"
              size="large"
              icon={<PlusIcon />}
              title="tenant_members.invite_members"
              onClick={() => {
                setShowInviteModal(true);
              }}
            />
          )}
        </div>
      )}
      <SuspenseOutlet />
      {canInviteMember && (
        <InviteMemberModal
          isOpen={showInviteModal}
          onClose={(isSuccessful) => {
            setShowInviteModal(false);

            if (!isSuccessful) {
              return;
            }

            // Refresh the shared cache even before the invitations list mounts.
            void mutate(invitationsKey);

            if (isInvitationTab) {
              return;
            }

            // Defer navigation to avoid modal closing render being interrupted
            startTransition(() => {
              void navigate(invitationsPath);
            });
          }}
        />
      )}
    </div>
  );
}

export default TenantMembers;
