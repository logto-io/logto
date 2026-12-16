import { type OidcConformanceConfig } from '@logto/schemas';
import { useEffect } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import useSWR from 'swr';

import useApi, { type RequestError } from '@/hooks/use-api';

import { type OidcConfigFormData } from './types';

const endpoint = 'api/configs/oidc-conformance';

const useConformanceConfigForm = ({ resetField, formState }: UseFormReturn<OidcConfigFormData>) => {
  const api = useApi();
  const { data, error, mutate } = useSWR<OidcConformanceConfig, RequestError>(endpoint);
  const isDirty = Boolean(formState.dirtyFields.oidcConformance?.updatedAtInSeconds);

  useEffect(() => {
    if (data && !isDirty) {
      resetField('oidcConformance.updatedAtInSeconds', {
        defaultValue: data.updatedAtInSeconds ?? false,
      });
    }
  }, [data, isDirty, resetField]);

  const save = async (config: OidcConformanceConfig) => {
    const updatedData = await api.patch(endpoint, { json: config }).json<OidcConformanceConfig>();

    resetField('oidcConformance.updatedAtInSeconds', {
      defaultValue: updatedData.updatedAtInSeconds ?? false,
    });
    void mutate(updatedData);
  };

  return {
    isDirty,
    isLoading: !data,
    errorMessage: error?.body?.message ?? error?.message,
    save,
  };
};

export default useConformanceConfigForm;
