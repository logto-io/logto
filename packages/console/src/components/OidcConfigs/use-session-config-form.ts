import { type OidcSessionConfig, oidcSessionConfigGuard } from '@logto/schemas';
import useSWR from 'swr';

import useApi, { type RequestError } from '@/hooks/use-api';

import { type OidcConfigFormData } from './types';

type SessionConfigResponse = OidcSessionConfig & {
  ttl: number;
};

const endpoint = 'api/configs/oidc/session';
const secondsPerDay = 24 * 60 * 60;
const { minValue, maxValue } = oidcSessionConfigGuard.shape.ttl._def.innerType;

export const minSessionTtlInDays = Math.ceil((minValue ?? 1) / secondsPerDay);
export const maxSessionTtlInDays = Math.floor(
  (maxValue ?? Number.MAX_SAFE_INTEGER) / secondsPerDay
);

const useSessionConfigForm = () => {
  const api = useApi();
  const { data, error, mutate } = useSWR<SessionConfigResponse, RequestError>(endpoint);

  const save = async ({ ttlInDays }: OidcConfigFormData['session']) => {
    const updatedData = await api
      .patch(endpoint, { json: { ttl: ttlInDays * secondsPerDay } })
      .json<SessionConfigResponse>();

    void mutate(updatedData);
    return Math.floor(updatedData.ttl / secondsPerDay);
  };

  return {
    data: data && { ttlInDays: Math.floor(data.ttl / secondsPerDay) },
    error,
    mutate,
    save,
  };
};

export default useSessionConfigForm;
