import { useState } from 'react';

import useAvailableDomains from '@/hooks/use-available-domains';

/** Prefer the newest custom domain unless the user selected a domain that is still available. */
const useDomainSelection = () => {
  const availableDomains = useAvailableDomains();
  const [selection, setSelection] = useState<string>();
  const selectedDomain =
    selection && availableDomains.includes(selection) ? selection : availableDomains[0];

  return [selectedDomain, setSelection] as const;
};

export default useDomainSelection;
