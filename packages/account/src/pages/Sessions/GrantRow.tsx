import { isCimdClientId } from '@logto/schemas';
import classNames from 'classnames';
import { useTranslation } from 'react-i18next';

import { isDevFeaturesEnabled } from '@ac/constants/env';
import { layoutClassNames } from '@ac/constants/layout';

import styles from './index.module.scss';
import {
  formatTimestamp,
  getDynamicAppDisplayName,
  type GrantedAppOrganization,
  type GrantedAppRow,
} from './utils';

type GrantRowProps = {
  readonly app: GrantedAppRow;
  readonly isEditable: boolean;
  readonly isRemoving: boolean;
  readonly removingOrganizationId?: string;
  readonly onRevoke?: () => void;
  readonly onRevokeOrganization?: (organization: GrantedAppOrganization) => void;
};

const GrantRow = ({
  app,
  isEditable,
  isRemoving,
  removingOrganizationId,
  onRevoke,
  onRevokeOrganization,
}: GrantRowProps) => {
  const { t, i18n } = useTranslation();

  const isDynamicApp = isCimdClientId(app.applicationId);
  // DEV: Incremental organization consent
  const connectedOrganizations =
    isDevFeaturesEnabled && !isDynamicApp ? (app.organizations ?? []) : [];

  return (
    <div className={classNames(styles.row, layoutClassNames.row)}>
      <div className={styles.sessionInfo}>
        {isDynamicApp ? (
          <div className={styles.dynamicAppName}>
            <span className={styles.deviceName}>
              {getDynamicAppDisplayName(app.applicationId, app.applicationName)}
            </span>
            <span className={styles.dynamicAppTag}>{t('account_center.sessions.dynamic_app')}</span>
          </div>
        ) : (
          <div className={styles.deviceName}>{app.applicationName}</div>
        )}
        {isDynamicApp && (
          <div className={styles.meta}>
            {t('account_center.sessions.client_id', { clientId: app.applicationId })}
          </div>
        )}
        <div className={styles.meta}>
          {t('account_center.sessions.granted_at', {
            date: formatTimestamp(app.iat, i18n.language),
          })}
        </div>
      </div>
      <div className={styles.actions}>
        {isEditable && onRevoke && (
          <button
            type="button"
            className={styles.revokeButton}
            disabled={isRemoving || Boolean(removingOrganizationId)}
            onClick={onRevoke}
          >
            {t('account_center.sessions.revoke_grant')}
          </button>
        )}
      </div>
      {connectedOrganizations.length > 0 && (
        <div className={styles.organizationsSection}>
          <div className={styles.organizationsLabel}>
            {t('account_center.sessions.connected_organizations')}
          </div>
          <ul className={styles.organizationList}>
            {connectedOrganizations.map((organization) => {
              const isRemovingOrganization = removingOrganizationId === organization.id;

              return (
                <li key={organization.id} className={styles.organizationItem}>
                  <span className={styles.organizationName}>{organization.name}</span>
                  {isEditable && onRevokeOrganization && (
                    <button
                      type="button"
                      className={styles.revokeOrganizationButton}
                      disabled={isRemoving || isRemovingOrganization}
                      onClick={() => {
                        onRevokeOrganization(organization);
                      }}
                    >
                      {t('account_center.sessions.revoke_organization')}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
};

export default GrantRow;
