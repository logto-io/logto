import {
  type OidcConformanceConfig,
  type OidcSessionConfig,
  oidcSessionConfigGuard,
} from '@logto/schemas';
import { useMemo } from 'react';
import useSWR from 'swr';

import { isDevFeaturesEnabled } from '@/consts/env';
import useApi, { type RequestError } from '@/hooks/use-api';

import { type OidcConfigFormData } from './types';

type SessionConfigResponse = OidcSessionConfig & {
  ttl: number;
};

const sessionEndpoint = 'api/configs/oidc/session';
const conformanceEndpoint = 'api/configs/oidc-conformance';
const secondsPerDay = 24 * 60 * 60;
const { minValue, maxValue } = oidcSessionConfigGuard.shape.ttl._def.innerType;

export const minSessionTtlInDays = Math.ceil((minValue ?? 1) / secondsPerDay);
export const maxSessionTtlInDays = Math.floor(
  (maxValue ?? Number.MAX_SAFE_INTEGER) / secondsPerDay
);

const useOidcConfigs = () => {
  const api = useApi();
  const {
    data: session,
    error: sessionError,
    mutate: mutateSession,
  } = useSWR<SessionConfigResponse, RequestError>(sessionEndpoint);
  // DEV: OIDC conformance
  const {
    data: conformance,
    error: conformanceError,
    mutate: mutateConformance,
  } = useSWR<OidcConformanceConfig, RequestError>(isDevFeaturesEnabled && conformanceEndpoint);

  const data = useMemo<OidcConfigFormData | undefined>(() => {
    // DEV: OIDC conformance
    if (!session || (isDevFeaturesEnabled && !conformance)) {
      return;
    }

    return {
      session: { ttlInDays: Math.floor(session.ttl / secondsPerDay) },
      oidcConformance: { updatedAtInSeconds: conformance?.updatedAtInSeconds ?? false },
    };
  }, [session, conformance]);

  const saveSession = async ({ ttlInDays }: OidcConfigFormData['session']) => {
    const updatedData = await api
      .patch(sessionEndpoint, { json: { ttl: ttlInDays * secondsPerDay } })
      .json<SessionConfigResponse>();

    void mutateSession(updatedData);
    return Math.floor(updatedData.ttl / secondsPerDay);
  };

  const saveConformance = async (config: OidcConformanceConfig) => {
    const updatedData = await api
      .patch(conformanceEndpoint, { json: config })
      .json<OidcConformanceConfig>();

    void mutateConformance(updatedData);
    return updatedData.updatedAtInSeconds ?? false;
  };

  return {
    data,
    error: sessionError ?? conformanceError,
    mutate: () => {
      void mutateSession();
      void mutateConformance();
    },
    saveSession,
    saveConformance,
  };
};

export default useOidcConfigs;
