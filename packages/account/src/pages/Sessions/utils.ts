import {
  type GetAccountUserSessionsResponse,
  type GetUserApplicationGrantsResponse,
} from '@logto/schemas';
import {
  normalizeUserApplicationGrantGroups,
  type UserApplicationGrantGroup,
} from '@logto/shared/universal';
import { trySafe } from '@silverhand/essentials';
import { format } from 'date-fns';

import { getDateFnsLocale } from '@ac/utils/date';
import type { PendingStepUpAction } from '@ac/utils/step-up';

export type AccountSession = GetAccountUserSessionsResponse['sessions'][number];
export type AccountGrant = GetUserApplicationGrantsResponse['grants'][number];
export { getSessionDisplayInfo } from '@logto/shared/universal';

/**
 * Format a timestamp to a locale-aware human-readable string.
 * Handles both seconds and milliseconds (if < 1 trillion, treated as seconds).
 */
export const formatTimestamp = (value?: number, language?: string) => {
  if (!value) {
    return '-';
  }

  const timestamp = value < 1_000_000_000_000 ? value * 1000 : value;

  return format(new Date(timestamp), 'PPp', { locale: getDateFnsLocale(language ?? 'en') });
};

export type GrantedAppRow = UserApplicationGrantGroup;
export type Organization = GrantedAppRow['organizations'][number];

export type RevokeAccessAction = Extract<
  PendingStepUpAction,
  { type: 'revoke-grant' | 'revoke-application-access' | 'revoke-organization-access' }
>;
export type RevokeAction =
  | RevokeAccessAction
  | Extract<PendingStepUpAction, { type: 'revoke-session' }>;

export const normalizeGrantRows = ({
  grants,
  applicationConsents,
}: GetUserApplicationGrantsResponse): GrantedAppRow[] => {
  return normalizeUserApplicationGrantGroups(grants, applicationConsents);
};

export const removeRevokedAccess = (rows: GrantedAppRow[], action: RevokeAccessAction) => {
  if (action.type !== 'revoke-organization-access') {
    return rows.filter((row) => row.applicationId !== action.applicationId);
  }

  return rows.map((row) => {
    if (row.applicationId !== action.applicationId) {
      return row;
    }

    const organizations = row.organizations.filter(({ id }) => id !== action.organizationId);
    return { ...row, organizations };
  });
};

export const getDynamicAppDisplayName = (clientId: string, name?: string) => {
  if (name && name !== clientId) {
    return name;
  }

  return trySafe(() => new URL(clientId).host) ?? clientId;
};
