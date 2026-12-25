import { type SignInExperience } from '@logto/schemas';
import useSWR from 'swr';

import { FormCardsSkeleton } from '@/components/FormCard/Skeleton';
import RequestDataError from '@/components/RequestDataError';
import { type RequestError } from '@/hooks/use-api';

import MfaForm from './MfaForm';
import PageWrapper from './PageWrapper';

function Mfa() {
  const { data, error, mutate, isLoading } = useSWR<SignInExperience, RequestError>(
    'api/sign-in-exp'
  );

  if (isLoading) {
    return (
      <PageWrapper>
        <FormCardsSkeleton fieldCounts={[1, 1]} />
      </PageWrapper>
    );
  }

  if (error) {
    return (
      <PageWrapper>
        <RequestDataError error={error} onRetry={mutate} />
      </PageWrapper>
    );
  }

  return (
    <PageWrapper>
      {data && (
        <MfaForm
          data={data.mfa}
          adaptiveMfa={data.adaptiveMfa}
          trustedDevice={data.trustedDevice}
          signInMethods={data.signIn.methods}
          onMfaUpdated={(mfa, adaptiveMfa, trustedDevice) => {
            void mutate({
              ...data,
              mfa,
              adaptiveMfa: adaptiveMfa ?? data.adaptiveMfa,
              ...(trustedDevice && { trustedDevice }),
            });
          }}
        />
      )}
    </PageWrapper>
  );
}

export default Mfa;
