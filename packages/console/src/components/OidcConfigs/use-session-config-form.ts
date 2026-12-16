import { type OidcSessionConfig, oidcSessionConfigGuard } from '@logto/schemas';
import { useEffect } from 'react';
import type { UseFormReturn } from 'react-hook-form';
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

const useSessionConfigForm = ({ resetField, formState }: UseFormReturn<OidcConfigFormData>) => {
  const api = useApi();
  const { data, error, mutate } = useSWR<SessionConfigResponse, RequestError>(endpoint);
  const isDirty = Boolean(formState.dirtyFields.session?.ttlInDays);

  useEffect(() => {
    if (data && !isDirty) {
      resetField('session.ttlInDays', { defaultValue: Math.floor(data.ttl / secondsPerDay) });
    }
  }, [data, isDirty, resetField]);

  const save = async ({ ttlInDays }: OidcConfigFormData['session']) => {
    const updatedData = await api
      .patch(endpoint, { json: { ttl: ttlInDays * secondsPerDay } })
      .json<SessionConfigResponse>();

    resetField('session.ttlInDays', { defaultValue: Math.floor(updatedData.ttl / secondsPerDay) });
    void mutate(updatedData);
  };

  return {
    isDirty,
    errorMessage: error?.body?.message ?? error?.message,
    save,
  };
};

export default useSessionConfigForm;
