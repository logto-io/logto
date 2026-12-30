import { useContext, useMemo } from 'react';

import { AppDataContext } from '@/contexts/AppDataProvider';
import useCustomDomain from '@/hooks/use-custom-domain';

import useDefaultDomain from './use-default-domain';

const useAvailableDomains = () => {
  const { isDefaultDomainEnabled } = useDefaultDomain();
  const { activeCustomDomains } = useCustomDomain();
  const { tenantEndpoint } = useContext(AppDataContext);

  return useMemo(() => {
    const defaultDomain = isDefaultDomainEnabled && tenantEndpoint?.host;

    return defaultDomain ? [...activeCustomDomains, defaultDomain] : activeCustomDomains;
  }, [activeCustomDomains, tenantEndpoint, isDefaultDomainEnabled]);
};

export default useAvailableDomains;
