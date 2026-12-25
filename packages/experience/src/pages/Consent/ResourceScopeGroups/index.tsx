import { ReservedResource } from '@logto/core-kit';
import { type MissingResourceScopes } from '@logto/schemas';
import { useTranslation } from 'react-i18next';

import ScopeGroup, { type Scope } from '../ScopeGroup';
import { mergeResourceScopes } from '../util';

type Props = {
  readonly userScopes?: Scope[];
  readonly missingResourceScopes?: MissingResourceScopes[];
  /** Older responses omit this list and keep the original layout. */
  readonly consentedResourceScopes?: MissingResourceScopes[];
  readonly hasConsentedScopes: boolean;
};

const ResourceScopeGroups = ({
  userScopes = [],
  missingResourceScopes,
  consentedResourceScopes,
  hasConsentedScopes,
}: Props) => {
  const { t } = useTranslation();
  const groups = mergeResourceScopes(missingResourceScopes, consentedResourceScopes);
  const hasUserScopes = userScopes.length > 0;
  const isLegacy = consentedResourceScopes === undefined;
  const groupProps = {
    isLegacy,
    isStatusVisible: !isLegacy && hasConsentedScopes,
    isOnlyGroup: hasUserScopes ? groups.length === 0 : groups.length === 1,
  };

  return (
    <>
      {hasUserScopes && <ScopeGroup {...groupProps} groupName="User Scopes" scopes={userScopes} />}
      {groups.map(({ resource, scopes }) => (
        <ScopeGroup
          key={resource.id}
          {...groupProps}
          groupName={
            resource.id === ReservedResource.Organization
              ? t('description.organization_scopes')
              : resource.name
          }
          scopes={scopes}
        />
      ))}
    </>
  );
};

export default ResourceScopeGroups;
