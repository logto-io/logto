import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import Minus from '@ac/assets/icons/minus.svg?react';

import type { Organization } from '../utils';

import styles from './index.module.scss';

type Props = {
  readonly appName: string;
  readonly organizations: readonly Organization[];
  readonly isRemoving: boolean;
  readonly onRevoke?: (organization: Organization) => void;
};

const collapsedCount = 2;

const OrganizationTags = ({ appName, organizations, isRemoving, onRevoke }: Props) => {
  const { t } = useTranslation(undefined, { keyPrefix: 'account_center.sessions' });
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? organizations : organizations.slice(0, collapsedCount);

  return (
    <div className={styles.organizations}>
      <div className={styles.title}>{t('organizations')}</div>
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

export default OrganizationTags;
