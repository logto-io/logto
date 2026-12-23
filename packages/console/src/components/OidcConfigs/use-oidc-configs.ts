import {
  type DemoAppsConfig,
  type OidcConformanceConfig,
  type OidcSessionConfig,
  oidcSessionConfigGuard,
} from '@logto/schemas';
import { useMemo } from 'react';
import useSWR from 'swr';

import useApi, { type RequestError } from '@/hooks/use-api';
import useDemoAppsConfig, { demoAppsEndpoint } from '@/hooks/use-demo-apps-config';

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
  const {
    data: conformance,
    error: conformanceError,
    mutate: mutateConformance,
  } = useSWR<OidcConformanceConfig, RequestError>(conformanceEndpoint);

  const { data: demoApps, error: demoAppsError, mutate: mutateDemoApps } = useDemoAppsConfig();

  const data = useMemo<OidcConfigFormData | undefined>(() => {
    if (!session || !conformance) {
      return;
    }

    return {
      demoApps,
      session: { ttlInDays: Math.floor(session.ttl / secondsPerDay) },
      oidcConformance: { updatedAtInSeconds: conformance.updatedAtInSeconds ?? false },
    };
  }, [session, conformance, demoApps]);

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

  const saveDemoApps = async (config: DemoAppsConfig) => {
    const updated = await api.put(demoAppsEndpoint, { json: config }).json<DemoAppsConfig>();
    await mutateDemoApps(updated, { revalidate: false });
    return updated.enabled;
  };

  return {
    data,
    error: sessionError ?? conformanceError,
    mutate: () => {
      void mutateSession();
      void mutateConformance();
    },
    demoAppsError,
    retryDemoApps: () => {
      void mutateDemoApps();
    },
    saveSession,
    saveConformance,
    saveDemoApps,
  };
};

export default useOidcConfigs;
