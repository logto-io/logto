import { type DefaultDomainConfig } from '@logto/schemas';
import useSWR from 'swr';

import { isCloud, isDevFeaturesEnabled } from '@/consts/env';

import useApi, { RequestError } from './use-api';

// DEV: Cloud default domain controls.
const hasDefaultDomainControl = isCloud && isDevFeaturesEnabled;
export const defaultDomainConfigPath = 'api/domains/default/config';

const useDefaultDomain = () => {
  const api = useApi();
  const { data, mutate, isLoading } = useSWR<DefaultDomainConfig, RequestError>(
    hasDefaultDomainControl && defaultDomainConfigPath,
    async () => {
      // Older regions can return a plain-text 404 during a rolling upgrade.
      const response = await api.get(defaultDomainConfigPath, { throwHttpErrors: false });
      if (!response.ok) {
        throw new RequestError(response.status);
      }
      return response.json<DefaultDomainConfig>();
    },
    { shouldRetryOnError: (error) => ![401, 403, 404].includes(error.status) }
  );

  return {
    // Keep the last known setting on revalidation errors. Only an explicit false removes the host.
    isDefaultDomainEnabled: data?.isDefaultDomainEnabled ?? true,
    hasDefaultDomainControl: hasDefaultDomainControl && Boolean(data),
    isLoading,
    mutate,
  };
};

export default useDefaultDomain;
