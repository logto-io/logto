import { useContext, useMemo } from 'react';

import { AppDataContext } from '@/contexts/AppDataProvider';

import useCustomDomain from './use-custom-domain';
import useDefaultDomain from './use-default-domain';

/** A public endpoint for guides and previews. Leave the Console's own routing unchanged. */
const usePublicTenantEndpoint = () => {
  const { tenantEndpoint } = useContext(AppDataContext);
  const { isDefaultDomainEnabled } = useDefaultDomain();
  const { activeCustomDomains } = useCustomDomain(false, !isDefaultDomainEnabled);
  const domain = activeCustomDomains[0];

  return useMemo(() => {
    if (isDefaultDomainEnabled) {
      return tenantEndpoint;
    }

    return domain ? new URL(`https://${domain}`) : undefined;
  }, [domain, isDefaultDomainEnabled, tenantEndpoint]);
};

export default usePublicTenantEndpoint;
