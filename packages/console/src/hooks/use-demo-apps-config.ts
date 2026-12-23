import { type DemoAppsConfig } from '@logto/schemas';
import { type Nullable } from '@silverhand/essentials';
import useSWR from 'swr';

import useApi, { RequestError } from './use-api';

export const demoAppsEndpoint = 'api/configs/demo-apps';

const useDemoAppsConfig = (shouldFetch = true) => {
  const api = useApi();
  const { data, error, mutate } = useSWR<Nullable<DemoAppsConfig>, RequestError>(
    shouldFetch ? demoAppsEndpoint : null,
    async () => {
      // Older Core instances can still return a plain-text 404 during a rolling upgrade.
      const response = await api.get(demoAppsEndpoint, { throwHttpErrors: false });
      if (response.status === 404) {
        return null;
      }
      if (!response.ok) {
        throw new RequestError(response.status);
      }

      return response.json<DemoAppsConfig>();
    }
  );

  return { data: data ?? undefined, error, mutate };
};

export default useDemoAppsConfig;
