import { type OidcConformanceConfig } from '@logto/schemas';
import useSWR from 'swr';

import useApi, { type RequestError } from '@/hooks/use-api';

const endpoint = 'api/configs/oidc-conformance';

const useConformanceConfigForm = () => {
  const api = useApi();
  const { data, error, mutate } = useSWR<OidcConformanceConfig, RequestError>(endpoint);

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
