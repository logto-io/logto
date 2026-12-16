import { isCimdClientId } from '@logto/schemas';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import Minus from '@/assets/icons/minus.svg?react';
import ClientIdentifier from '@/components/ClientIdentifier';
import DynamicAppName from '@/components/DynamicAppName';
import { getDynamicAppDisplayName } from '@/components/DynamicAppName/utils';
import Button from '@/ds-components/Button';
import DangerousRaw from '@/ds-components/DangerousRaw';
import IconButton from '@/ds-components/IconButton';
import Tag from '@/ds-components/Tag';
import TextLink from '@/ds-components/TextLink';
import { useConfirmModal } from '@/hooks/use-confirm-modal';

import type { GrantedThirdPartyAppRow } from '../use-user-third-party-grants';

import styles from './index.module.scss';
import type { Organization } from './use-revoke-access';

type Props = {
  readonly app: GrantedThirdPartyAppRow;
  readonly userName: string;
  readonly isReadOnly: boolean;
  readonly onRevoke: (organization?: Organization) => Promise<void>;
};

const collapsedCount = 2;

function ConsentRow({ app, userName, isReadOnly, onRevoke }: Props) {
  const { t, i18n } = useTranslation(undefined, {
    keyPrefix: 'admin_console.user_details.third_party_apps',
  });
  const { show } = useConfirmModal();
  const [expanded, setExpanded] = useState(false);
  const [pending, setPending] = useState(false);
  const { applicationId, applicationName, createdAt, grantIds, organizations } = app;
  const dynamic = isCimdClientId(applicationId);
  const name = dynamic ? getDynamicAppDisplayName(applicationId, applicationName) : applicationName;
  const label = ({ id, name }: Organization) =>
    organizations.some((other) => other.name === name && other.id !== id)
      ? `${name} (${id})`
      : name;

  const confirm = async (organization?: Organization) => {
    const values = { app: name, user: userName, organization: organization?.name };
    const description = () => {
      if (organization) {
        return t('revoke_organization_access_description', values);
      }
      if (grantIds.length === 0) {
        return t('revoke_organizations_description', {
          ...values,
          organizations: new Intl.ListFormat(i18n.language).format(
            organizations.map((item) => label(item))
          ),
        });
      }
      return t('revoke_all_description', values);
    };
    const [confirmed] = await show({
      title: (
        <DangerousRaw>
          {t(organization ? 'revoke_organization_access_title' : 'revoke_all_title', values)}
        </DangerousRaw>
      ),
      className: styles.confirmation,
      ModalContent:
        organizations.length === 0
          ? t('revoke_access_description')
          : () => (
              <>
                {description()}
                <p>{t('token_warning')}</p>
              </>
            ),
      confirmButtonText: organization
        ? 'user_details.third_party_apps.revoke_organization_access'
        : 'user_details.third_party_apps.revoke_all',
    });
    if (!confirmed) {
      return;
    }

    setPending(true);
    try {
      await onRevoke(organization);
    } finally {
      setPending(false);
    }
  };

  return (
    <li className={styles.row}>
      <div className={styles.header}>
        <div className={styles.identity}>
          {dynamic ? (
            <DynamicAppName hasTag clientId={applicationId} name={applicationName} />
          ) : (
            <TextLink to={`/applications/${applicationId}`}>{name}</TextLink>
          )}
          <span className={styles.identifier}>
            {dynamic ? <ClientIdentifier value={applicationId} /> : applicationId}
          </span>
        </div>
        {!isReadOnly && (
          <Button
            type="text"
            size="small"
            title="user_details.third_party_apps.revoke_all"
            aria-label={t('revoke_all_title', { app: name })}
            isLoading={pending}
            onClick={() => {
              void confirm();
            }}
          />
        )}
      </div>
      <div className={styles.date}>
        {createdAt === undefined
          ? t('no_active_device_authorizations')
          : `${t('access_created_at_column')}: ${createdAt}`}
      </div>
      {organizations.length > 0 && (
        <div className={styles.organizations}>
          <span>{t('organizations')}</span>
          {(expanded ? organizations : organizations.slice(0, collapsedCount)).map(
            (organization) => (
              <Tag key={organization.id} variant="plain" className={styles.organization}>
                <span>{label(organization)}</span>
                {!isReadOnly && (
                  <IconButton
                    size="small"
                    disabled={pending}
                    aria-label={t('revoke_organization_access_title', {
                      app: name,
                      organization: label(organization),
                    })}
                    onClick={() => {
                      void confirm({ id: organization.id, name: label(organization) });
                    }}
                  >
                    <Minus />
                  </IconButton>
                )}
              </Tag>
            )
          )}
          {organizations.length > collapsedCount && (
            <Button
              type="text"
              size="small"
              aria-expanded={expanded}
              title={
                <DangerousRaw>
                  {expanded
                    ? t('show_less')
                    : t('show_more', { count: organizations.length - collapsedCount })}
                </DangerousRaw>
              }
              onClick={() => {
                setExpanded(!expanded);
              }}
            />
          )}
        </div>
      )}
    </li>
  );
}

export default ConsentRow;
