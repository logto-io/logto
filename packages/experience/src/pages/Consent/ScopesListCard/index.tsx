import { UserScope } from '@logto/core-kit';
import { type ConsentInfoResponse } from '@logto/schemas';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import ResourceScopeGroups from '../ResourceScopeGroups';

import styles from './index.module.scss';

const isUserScope = (scope: string): scope is UserScope =>
  Object.values<string>(UserScope).includes(scope);

type Props = {
  readonly userScopes: ConsentInfoResponse['missingOIDCScope'];
  readonly missingResourceScopes: ConsentInfoResponse['missingResourceScopes'];
  readonly consentedResourceScopes: ConsentInfoResponse['consentedResourceScopes'];
  readonly hasConsentedScopes: boolean;
  readonly appName: string;
  readonly className?: string;
};

const ScopesListCard = ({
  userScopes,
  missingResourceScopes,
  consentedResourceScopes,
  hasConsentedScopes,
  appName,
  className,
}: Props) => {
  const { t } = useTranslation();

  const userScopesData = useMemo(
    () =>
      userScopes?.map((scope) => ({
        id: scope,
        name: scope,
        isConsented: false,
        description: isUserScope(scope)
          ? // We have ':' in the user scope, need to change the nsSeparator to '|' to avoid i18n ns matching
            t(`user_scopes.descriptions.${scope}`, { nsSeparator: '|' })
          : undefined,
      })),
    [t, userScopes]
  );

  if (
    !userScopesData?.length &&
    !missingResourceScopes?.length &&
    !consentedResourceScopes?.length
  ) {
    return null;
  }

  return (
    <div className={className}>
      <div className={styles.title}>
        {t(`description.authorize_personal_data_usage`, { name: appName })}
      </div>
      <div className={styles.cardWrapper}>
        <ResourceScopeGroups
          userScopes={userScopesData}
          missingResourceScopes={missingResourceScopes}
          consentedResourceScopes={consentedResourceScopes}
          hasConsentedScopes={hasConsentedScopes}
        />
      </div>
    </div>
  );
};

export default ScopesListCard;
