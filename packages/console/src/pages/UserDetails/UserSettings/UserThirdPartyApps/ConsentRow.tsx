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

import styles from './index.module.scss';
import type { Organization, Revocation, RevocationState } from './use-revoke-access';
import type { GrantedThirdPartyAppRow } from './use-user-third-party-grants';

type Props = {
  readonly app: GrantedThirdPartyAppRow;
  readonly userName: string;
  readonly isReadOnly: boolean;
  readonly state?: RevocationState;
  readonly onRevoke: (action: Revocation) => Promise<void>;
};

const collapsedCount = 2;
const titleKeys = {
  disconnect: 'disconnect_title',
  all: 'revoke_all_title',
  grants: 'retry_title',
} as const;
const buttonKeys = {
  disconnect: 'user_details.third_party_apps.disconnect',
  all: 'user_details.third_party_apps.revoke_all',
  grants: 'general.retry',
} as const;

function ConsentRow({ app, userName, isReadOnly, state, onRevoke }: Props) {
  const { t, i18n } = useTranslation(undefined, {
    keyPrefix: 'admin_console.user_details.third_party_apps',
  });
  const { show } = useConfirmModal();
  const [expanded, setExpanded] = useState(false);
  const { applicationId, applicationName, createdAt, grantIds, organizations } = app;
  const dynamic = isCimdClientId(applicationId);
  const name = dynamic ? getDynamicAppDisplayName(applicationId, applicationName) : applicationName;
  const pending = state?.type === 'pending';
  const label = ({ id, name }: Organization) =>
    organizations.some((other) => other.name === name && other.id !== id)
      ? `${name} (${id})`
      : name;

  const getFailure = (): { message: string; retry?: Revocation } | undefined => {
    if (state?.type === 'disconnect') {
      const target = organizations.find(({ id }) => id === state.organization.id);
      return (
        target && { message: t('disconnect_failed', { app: name, organization: label(target) }) }
      );
    }
    if (state?.type === 'clear') {
      return { message: t('clear_failed'), retry: { type: 'all' } };
    }
    if (state?.type === 'grants') {
      // A new grant or consent changes the scope. Require a fresh full revocation then.
      if (organizations.length > 0 || grantIds.some((id) => !state.failedIds.includes(id))) {
        return { message: t('access_changed') };
      }
      const remaining = t('remaining_grants', { count: grantIds.length });
      return {
        message: dynamic ? remaining : `${t('organizations_cleared')} ${remaining}`,
        retry: { type: 'grants' },
      };
    }
  };
  const failure = getFailure();
  const retry = failure?.retry;

  const confirm = async (action: Revocation) => {
    const organization = action.type === 'disconnect' ? label(action.organization) : undefined;
    const values = { app: name, user: userName, organization };
    const description = () => {
      if (action.type === 'disconnect') {
        return t('disconnect_description', values);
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
      title: <DangerousRaw>{t(titleKeys[action.type], values)}</DangerousRaw>,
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
      confirmButtonText: buttonKeys[action.type],
    });
    if (confirmed) {
      await onRevoke(action);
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
        {!isReadOnly && !retry && (
          <Button
            type="text"
            size="small"
            title="user_details.third_party_apps.revoke_all"
            aria-label={t('revoke_all_title', { app: name })}
            isLoading={pending}
            onClick={() => {
              void confirm({ type: 'all' });
            }}
          />
        )}
      </div>
      {createdAt && (
        <div className={styles.date}>
          {t('access_created_at_column')}: {createdAt}
        </div>
      )}
      {organizations.length > 0 && (
        <div className={styles.organizations}>
          {t(createdAt ? 'organizations' : 'organizations_only')}
          {(expanded ? organizations : organizations.slice(0, collapsedCount)).map(
            (organization) => (
              <Tag key={organization.id} variant="plain" className={styles.organization}>
                <span>{label(organization)}</span>
                {!isReadOnly && (
                  <IconButton
                    size="small"
                    disabled={pending}
                    aria-label={t('disconnect_title', {
                      app: name,
                      organization: label(organization),
                    })}
                    onClick={() => {
                      void confirm({ type: 'disconnect', organization });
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
      {failure && (
        <div role="alert" className={styles.error}>
          {failure.message}
          {!isReadOnly && retry && (
            <Button
              title="general.retry"
              type="text"
              size="small"
              onClick={() => {
                void confirm(retry);
              }}
            />
          )}
        </div>
      )}
    </li>
  );
}

export default ConsentRow;
