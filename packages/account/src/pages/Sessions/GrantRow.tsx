import { isCimdClientId } from '@logto/schemas';
import classNames from 'classnames';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import ConfirmModal from '@ac/components/ConfirmModal';
import { isDevFeaturesEnabled } from '@ac/constants/env';
import { layoutClassNames } from '@ac/constants/layout';

import OrganizationTags from './OrganizationTags';
import styles from './index.module.scss';
import {
  formatTimestamp,
  getDynamicAppDisplayName,
  type ApplicationRevocation,
  type GrantedAppRow,
  type Organization,
  type RevokeAccessAction,
} from './utils';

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

type Props = {
  readonly app: GrantedAppRow | ApplicationRevocation;
  readonly isEditable: boolean;
  readonly isRemoving: boolean;
  readonly onRevoke: (action: RevokeAccessAction) => void;
};

const GrantRow = ({ app, isEditable, isRemoving, onRevoke }: Props) => {
  const { t, i18n } = useTranslation(undefined, { keyPrefix: 'account_center.sessions' });
  const [target, setTarget] = useState<{ organization?: Organization }>();
  const { applicationId, applicationName } = app;
  const isRetry = 'type' in app;
  const isDynamicApp = isCimdClientId(applicationId);
  const name = isDynamicApp
    ? getDynamicAppDisplayName(applicationId, applicationName)
    : applicationName;
  // DEV: Incremental organization consent
  const showConsents = isDevFeaturesEnabled;
  const organizations =
    showConsents && !isDynamicApp && !isRetry ? getOrganizationLabels(app.organizations) : [];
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
    } else if (isRetry) {
      onRevoke(app);
    } else if (showConsents && !isDynamicApp) {
      onRevoke({ type: 'revoke-application-access', applicationId, applicationName });
    } else {
      onRevoke({ type: 'revoke-grant', applicationId, grantIds: app.grantIds });
    }
  };

  const description = () => {
    if (target?.organization) {
      return t('revoke_access_description', {
        app: name,
        organization: target.organization.name,
      });
    }
    if (isRetry) {
      return t('revoke_all_description', { app: name });
    }
    if (app.grantIds.length === 0) {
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

  const authorizationStatus = (
    <div className={styles.meta}>
      {isRetry
        ? t('revocation_incomplete')
        : app.iat === undefined
          ? t('no_active_device_authorizations')
          : t('granted_at', { date: formatTimestamp(app.iat, i18n.language) })}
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
        {!showConsents && authorizationStatus}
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
      {showConsents && authorizationStatus}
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
