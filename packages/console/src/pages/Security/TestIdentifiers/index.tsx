import { type TestIdentifiersConfig } from '@logto/schemas';
import { Navigate } from 'react-router-dom';
import useSWR from 'swr';

import { FormCardSkeleton } from '@/components/FormCard';
import PageMeta from '@/components/PageMeta';
import RequestDataError from '@/components/RequestDataError';
import { type RequestError } from '@/hooks/use-api';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';

import { SecurityTabs } from '../types';

import TestIdentifiersForm from './TestIdentifiersForm';
import styles from './index.module.scss';

function TestIdentifiers() {
  const {
    access: { canReadCredentials, isReadOnly },
  } = useCurrentTenantScopes();
  const { data, error, mutate } = useSWR<TestIdentifiersConfig, RequestError>(
    canReadCredentials && 'api/configs/test-identifiers'
  );

  if (isReadOnly) {
    return <Navigate replace to={`../${SecurityTabs.PasswordPolicy}`} />;
  }

  return (
    <div className={styles.content}>
      <PageMeta titleKey={['security.tabs.test_identifiers', 'security.page_title']} />
      {!data && !error && <FormCardSkeleton formFieldCount={1} />}
      {error && <RequestDataError error={error} onRetry={mutate} />}
      {data && <TestIdentifiersForm data={data} onUpdated={mutate} />}
    </div>
  );
}

export default TestIdentifiers;
