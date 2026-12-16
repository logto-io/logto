import { type OidcConformanceConfig } from '@logto/schemas';
import useSWR from 'swr';

import { isDevFeaturesEnabled } from '@/consts/env';
import useApi, { type RequestError } from '@/hooks/use-api';

const endpoint = 'api/configs/oidc-conformance';

const useConformanceConfigForm = () => {
  const api = useApi();
  // DEV: OIDC conformance. Let the session form initialize without fetching the hidden config.
  const { data, error, mutate } = useSWR<OidcConformanceConfig, RequestError>(
    isDevFeaturesEnabled && endpoint,
    { fallbackData: isDevFeaturesEnabled ? undefined : {} }
  );

  const save = async (config: OidcConformanceConfig) => {
    const updatedData = await api.patch(endpoint, { json: config }).json<OidcConformanceConfig>();

    void mutate(updatedData);
    return updatedData.updatedAtInSeconds ?? false;
  };

  return {
    data: data && { updatedAtInSeconds: data.updatedAtInSeconds ?? false },
    error,
    mutate,
    save,
  };
};

export default useConformanceConfigForm;
