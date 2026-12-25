import {
  type ConnectorResponse,
  type DesensitizedSocialTokenSetSecret,
  type DesensitizedEnterpriseSsoTokenSetSecret,
} from '@logto/schemas';

import { TokenStatus } from '@/types/connector';

export const getTokenStatus = (
  isTokenStorageSupported?: boolean,
  tokenSecret?: DesensitizedSocialTokenSetSecret | DesensitizedEnterpriseSsoTokenSetSecret
): TokenStatus => {
  if (!isTokenStorageSupported) {
    return TokenStatus.NotApplicable;
  }

  if (!tokenSecret) {
    return TokenStatus.Inactive;
  }

  const {
    metadata: { expiresAt },
  } = tokenSecret;

  const isExpired = expiresAt && expiresAt < Math.ceil(Date.now() / 1000);

  if (isExpired) {
    return TokenStatus.Expired;
  }

  return TokenStatus.Active;
};

export const formatVerificationLimits = (
  limits: NonNullable<ConnectorResponse['managedVerificationLimits']>,
  locale: string
) => {
  const { expirationDuration, maxRetryAttempts } = limits;
  const isWholeMinutes = expirationDuration % 60 === 0;

  return {
    duration: new Intl.NumberFormat(locale, {
      style: 'unit',
      unit: isWholeMinutes ? 'minute' : 'second',
      unitDisplay: 'long',
    }).format(isWholeMinutes ? expirationDuration / 60 : expirationDuration),
    attempts: new Intl.NumberFormat(locale).format(maxRetryAttempts),
  };
};
