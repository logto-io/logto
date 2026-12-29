import FormCard from '@/components/FormCard';
import FormField from '@/ds-components/FormField';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';

import ConsentList from './ConsentList';

type Props = {
  readonly userId: string;
};

function UserThirdPartyApps({ userId }: Props) {
  const {
    access: { isReadOnly },
  } = useCurrentTenantScopes();

  return (
    <FormCard
      title="user_details.third_party_apps.title"
      description="user_details.third_party_apps.description"
    >
      <FormField title="user_details.third_party_apps.field_name">
        <ConsentList key={userId} userId={userId} isReadOnly={isReadOnly} />
      </FormField>
    </FormCard>
  );
}

export default UserThirdPartyApps;
