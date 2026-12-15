import FormCard from '@/components/FormCard';
import { isDevFeaturesEnabled } from '@/consts/env';
import FormField from '@/ds-components/FormField';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';

import ConsentList from './ConsentList';
import GrantsTable from './GrantsTable';

type Props = {
  readonly userId: string;
  readonly userName: string;
};

function UserThirdPartyApps({ userId, userName }: Props) {
  const {
    access: { isReadOnly },
  } = useCurrentTenantScopes();

  return (
    <FormCard
      title="user_details.third_party_apps.title"
      description="user_details.third_party_apps.description"
    >
      <FormField title="user_details.third_party_apps.field_name">
        {/* DEV: Incremental organization consent */}
        {isDevFeaturesEnabled ? (
          <ConsentList key={userId} userId={userId} userName={userName} isReadOnly={isReadOnly} />
        ) : (
          <GrantsTable userId={userId} isReadOnly={isReadOnly} />
        )}
      </FormField>
    </FormCard>
  );
}

export default UserThirdPartyApps;
