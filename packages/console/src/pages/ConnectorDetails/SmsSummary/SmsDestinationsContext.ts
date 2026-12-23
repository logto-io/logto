import { noop } from '@silverhand/essentials';
import { createContext } from 'react';

/** Reveals the full SMS country list, and focuses the given country when it can be enabled. */
export const SmsDestinationsContext = createContext<(countryCode?: string) => void>(noop);
