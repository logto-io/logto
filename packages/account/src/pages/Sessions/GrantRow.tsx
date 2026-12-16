import { isCimdClientId } from '@logto/schemas';
import classNames from 'classnames';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import Minus from '@ac/assets/icons/minus.svg?react';
import ConfirmModal from '@ac/components/ConfirmModal';
import { isDevFeaturesEnabled } from '@ac/constants/env';
import { layoutClassNames } from '@ac/constants/layout';

import styles from './index.module.scss';
import {
  formatTimestamp,
  getDynamicAppDisplayName,
  type GrantedAppRow,
  type RevokeAccessAction,
} from './utils';

type Organization = GrantedAppRow['organizations'][number];
const collapsedCount = 2;

const getOrganizationLabels = (organizations: readonly Organization[]) => {
  const counts = new Map<string, number>();
  for (const { name } of organizations) {
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }

  return organizations.map(({ id, name }) => ({
    id,
    name: counts.get(name) === 1 ? name : `${name} (${id})`,
  }));
};

type GrantRowProps = {
  readonly app: GrantedAppRow;
  readonly isEditable: boolean;
  readonly isRemoving: boolean;
  readonly onRevoke: (action: RevokeAccessAction) => void;
};

type OrganizationTagsProps = {
  readonly appName: string;
  readonly organizations: GrantedAppRow['organizations'];
  readonly isRemoving: boolean;
  readonly onRevoke?: (organization: Organization) => void;
};

const OrganizationTags = ({
  appName,
  organizations,
  isRemoving,
  onRevoke,
}: OrganizationTagsProps) => {
  const { t } = useTranslation(undefined, { keyPrefix: 'account_center.sessions' });
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? organizations : organizations.slice(0, collapsedCount);

  return (
    <div className={styles.organizations}>
      <div className={styles.meta}>{t('organizations')}</div>
      <div className={styles.tags}>
        {visible.map((organization) =>
          onRevoke ? (
            <button
              key={organization.id}
              type="button"
              className={styles.tag}
              disabled={isRemoving}
              aria-label={t('revoke_access_label', {
                app: appName,
                organization: organization.name,
              })}
              onClick={() => {
                onRevoke(organization);
              }}
            >
              <span>{organization.name}</span>
              <Minus aria-hidden="true" />
            </button>
          ) : (
            <span key={organization.id} className={styles.tag}>
              {organization.name}
            </span>
          )
        )}
        {organizations.length > collapsedCount && (
          <button
            className={styles.showMore}
            type="button"
            aria-expanded={expanded}
            onClick={() => {
              setExpanded(!expanded);
            }}
          >
            {expanded
              ? t('show_less')
              : t('show_more', { count: organizations.length - collapsedCount })}
          </button>
        )}
      </div>
    </div>
  );
};

const GrantRow = ({ app, isEditable, isRemoving, onRevoke }: GrantRowProps) => {
  const { t, i18n } = useTranslation(undefined, { keyPrefix: 'account_center.sessions' });
  const [target, setTarget] = useState<{ organization?: Organization }>();
  const { applicationId, applicationName, grantIds, iat } = app;
  const isDynamicApp = isCimdClientId(applicationId);
  const name = isDynamicApp
    ? getDynamicAppDisplayName(applicationId, applicationName)
    : applicationName;
  // DEV: Incremental organization consent
  const showConsents = isDevFeaturesEnabled;
  const organizations =
    showConsents && !isDynamicApp ? getOrganizationLabels(app.organizations) : [];
  const revokeKey = showConsents ? 'revoke_all' : 'revoke_grant';
  const confirmKey = target?.organization ? 'revoke_access' : revokeKey;

  const confirm = () => {
    setTarget(undefined);
    if (target?.organization) {
      onRevoke({
        type: 'revoke-organization-access',
        applicationId,
        organizationId: target.organization.id,
      });
    } else if (showConsents && !isDynamicApp) {
      onRevoke({ type: 'revoke-application-access', applicationId });
    } else {
      onRevoke({ type: 'revoke-grant', applicationId, grantIds });
    }
  };

  const description = () => {
    if (target?.organization) {
      return t('revoke_access_description', {
        app: name,
        organization: target.organization.name,
      });
    }
    if (grantIds.length === 0) {
      return t('revoke_organizations_description', {
        app: name,
        organizations: new Intl.ListFormat(i18n.language).format(
          organizations.map(({ name }) => name)
        ),
      });
    }
    return t(organizations.length > 0 ? 'revoke_all_description' : 'revoke_personal_description', {
      app: name,
    });
  };

  const authorizationTime = (
    <div className={styles.meta}>
      {iat === undefined
        ? t('no_active_device_authorizations')
        : t('granted_at', { date: formatTimestamp(iat, i18n.language) })}
    </div>
  );

  return (
    <div
      className={classNames(styles.row, layoutClassNames.row, showConsents && styles.consentRow)}
    >
      <div className={styles.sessionInfo}>
        {isDynamicApp ? (
          <div className={styles.dynamicAppName}>
            <span className={styles.deviceName}>{name}</span>
            <span className={styles.dynamicAppTag}>{t('dynamic_app')}</span>
          </div>
        ) : (
          <div className={styles.deviceName}>{name}</div>
        )}
        {isDynamicApp && (
          <div className={styles.meta}>{t('client_id', { clientId: applicationId })}</div>
        )}
        {!showConsents && authorizationTime}
      </div>
      <div className={styles.actions}>
        {isEditable && (
          <button
            type="button"
            className={styles.revokeButton}
            disabled={isRemoving}
            aria-label={showConsents ? `${t('revoke_all')} · ${name}` : undefined}
            onClick={() => {
              setTarget({});
            }}
          >
            {t(revokeKey)}
          </button>
        )}
      </div>
      {showConsents && authorizationTime}
      {organizations.length > 0 && (
        <OrganizationTags
          appName={name}
          organizations={organizations}
          isRemoving={isRemoving}
          onRevoke={
            isEditable
              ? (organization) => {
                  setTarget({ organization });
                }
              : undefined
          }
        />
      )}
      {isEditable && target && (
        <ConfirmModal
          isOpen
          isScrollable={showConsents}
          title={`account_center.sessions.${confirmKey}_title`}
          confirmText={`account_center.sessions.${confirmKey}`}
          confirmButtonType="danger"
          onConfirm={confirm}
          onCancel={() => {
            setTarget(undefined);
          }}
        >
          {showConsents ? (
            <>
              {description()}
              <p className={styles.tokenWarning}>{t('token_warning')}</p>
            </>
          ) : (
            t('revoke_grant_description')
          )}
        </ConfirmModal>
      )}
    </div>
  );
};

export default GrantRow;
