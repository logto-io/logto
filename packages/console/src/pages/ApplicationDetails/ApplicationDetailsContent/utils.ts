import {
  ApplicationType,
  customClientMetadataDefault,
  customClientMetadataGuard,
  type ApplicationResponse,
} from '@logto/schemas';
import { cond, conditional, type DeepPartial } from '@silverhand/essentials';

import { isJsonObject } from '@/utils/json';

const { minValue: minGrantTtlValue, maxValue: maxGrantTtlValue } =
  customClientMetadataGuard.shape.grantTtlInDays._def.innerType;
export const minGrantTtl = minGrantTtlValue ?? Number.NEGATIVE_INFINITY;
export const maxGrantTtl = maxGrantTtlValue ?? Number.POSITIVE_INFINITY;

const { minValue: minRefreshTokenTtlValue, maxValue: maxRefreshTokenTtlValue } =
  customClientMetadataGuard.shape.refreshTokenTtlInDays._def.innerType;
const minRefreshTokenTtl = minRefreshTokenTtlValue ?? Number.NEGATIVE_INFINITY;
const maxRefreshTokenTtl = maxRefreshTokenTtlValue ?? Number.POSITIVE_INFINITY;

export const isValidGrantTtl = (value: number | undefined): value is number =>
  value !== undefined && Number.isInteger(value) && value >= minGrantTtl && value <= maxGrantTtl;

const isValidRefreshTokenTtl = (value: number | undefined): value is number =>
  value !== undefined &&
  Number.isInteger(value) &&
  value >= minRefreshTokenTtl &&
  value <= maxRefreshTokenTtl;

export const parseOptionalGrantTtlInput = (rawValue: unknown): number | undefined => {
  if (rawValue === undefined || rawValue === null) {
    return;
  }

  if (typeof rawValue === 'number') {
    return rawValue;
  }

  if (typeof rawValue === 'string') {
    const trimmed = rawValue.trim();

    if (trimmed === '') {
      return;
    }

    return /^-?\d+$/.test(trimmed) ? Number(trimmed) : Number.NaN;
  }

  return Number.NaN;
};

type GrantTtlNoticeKey =
  | 'application_details.grant_ttl_greater_than_refresh_token_ttl_spa'
  | 'application_details.grant_ttl_greater_than_refresh_token_ttl_no_rotation'
  | 'application_details.grant_ttl_less_than_refresh_token_ttl';

export const getGrantTtlNoticeKey = ({
  applicationType,
  grantTtlInDays,
  refreshTokenTtlInDays,
  rotateRefreshToken,
}: {
  applicationType: ApplicationType;
  grantTtlInDays: unknown;
  refreshTokenTtlInDays: unknown;
  rotateRefreshToken: boolean | undefined;
}): GrantTtlNoticeKey | undefined => {
  const parsedGrantTtl = parseOptionalGrantTtlInput(grantTtlInDays);

  if (!isValidGrantTtl(parsedGrantTtl)) {
    return;
  }

  const effectiveRefreshTokenTtlInDays =
    refreshTokenTtlInDays === undefined
      ? customClientMetadataDefault.refreshTokenTtlInDays
      : parseOptionalGrantTtlInput(refreshTokenTtlInDays);

  if (!isValidRefreshTokenTtl(effectiveRefreshTokenTtlInDays)) {
    return;
  }

  if (parsedGrantTtl < effectiveRefreshTokenTtlInDays) {
    return 'application_details.grant_ttl_less_than_refresh_token_ttl';
  }

  if (parsedGrantTtl > effectiveRefreshTokenTtlInDays) {
    const isRotationEnabled = rotateRefreshToken ?? customClientMetadataDefault.rotateRefreshToken;

    if (!isRotationEnabled) {
      return 'application_details.grant_ttl_greater_than_refresh_token_ttl_no_rotation';
    }

    if (applicationType === ApplicationType.SPA) {
      return 'application_details.grant_ttl_greater_than_refresh_token_ttl_spa';
    }
  }
};

export const shouldShowProviderTokenAccessTab = (
  application: Pick<ApplicationResponse, 'type' | 'isThirdParty'>
) => application.type === ApplicationType.MachineToMachine && !application.isThirdParty;

type ProtectedAppMetadataType = ApplicationResponse['protectedAppMetadata'];

export type ApplicationForm = {
  name: ApplicationResponse['name'];
  description?: ApplicationResponse['description'];
  oidcClientMetadata?: ApplicationResponse['oidcClientMetadata'];
  customClientMetadata?: ApplicationResponse['customClientMetadata'];
  isAdmin?: ApplicationResponse['isAdmin'];
  // eslint-disable-next-line @typescript-eslint/ban-types
  protectedAppMetadata?: Omit<Exclude<ProtectedAppMetadataType, null>, 'customDomains'>; // Custom domains are handled separately
  customData?: string;
};

const mapToUriFormatArrays = (value?: string[]) => value?.filter(Boolean);

const mapToUriOriginFormatArrays = (value?: string[]) =>
  value?.filter(Boolean).map((uri) => uri.replace(/\/*$/, ''));

const parseProtectedAppMetadataFromResponse = (
  protectedAppMetadata: NonNullable<ProtectedAppMetadataType>
): ApplicationForm['protectedAppMetadata'] => {
  return {
    ...protectedAppMetadata,
    sessionDuration: protectedAppMetadata.sessionDuration / 3600 / 24,
  };
};

const parseProtectedAppMetadataToPayload = (
  protectedAppMetadata: NonNullable<ApplicationForm['protectedAppMetadata']>
): NonNullable<DeepPartial<ApplicationResponse>['protectedAppMetadata']> => {
  return {
    ...protectedAppMetadata,
    sessionDuration: protectedAppMetadata.sessionDuration * 3600 * 24,
  };
};

export const applicationFormDataParser = {
  fromResponse: (data: ApplicationResponse): ApplicationForm => {
    const {
      name,
      description,
      oidcClientMetadata,
      customClientMetadata,
      isAdmin,
      /** Specific metadata for protected apps */
      protectedAppMetadata,
      customData,
    } = data;

    return {
      name,
      ...cond(
        !protectedAppMetadata && {
          description,
          oidcClientMetadata,
          customClientMetadata: {
            ...customClientMetadataDefault,
            ...customClientMetadata,
          },
          customData: JSON.stringify(customData, null, 2),
          isAdmin,
        }
      ),
      ...cond(
        protectedAppMetadata && {
          protectedAppMetadata: parseProtectedAppMetadataFromResponse(protectedAppMetadata),
        }
      ),
    };
  },
  toRequestPayload: (
    data: ApplicationForm,
    { isDevFeaturesEnabled = true }: { isDevFeaturesEnabled?: boolean } = {}
  ): DeepPartial<ApplicationResponse> => {
    const {
      name,
      description,
      oidcClientMetadata,
      customClientMetadata,
      isAdmin,
      protectedAppMetadata,
      customData,
    } = data;

    return {
      name,
      ...cond(
        !protectedAppMetadata && {
          description,
          oidcClientMetadata: {
            ...oidcClientMetadata,
            redirectUris: mapToUriFormatArrays(oidcClientMetadata?.redirectUris),
            postLogoutRedirectUris: mapToUriFormatArrays(
              oidcClientMetadata?.postLogoutRedirectUris
            ),
            // Empty string is not a valid URL
            backchannelLogoutUri: cond(oidcClientMetadata?.backchannelLogoutUri),
          },
          customClientMetadata: {
            ...customClientMetadata,
            // DEV: Customizable grant TTL per application. Hidden fields can retain saved values;
            // delete this entire line (and the `isDevFeaturesEnabled` option) when graduating.
            ...conditional(!isDevFeaturesEnabled && { grantTtlInDays: undefined }),
            corsAllowedOrigins: mapToUriOriginFormatArrays(
              customClientMetadata?.corsAllowedOrigins
            ),
          },
          ...conditional(
            // Invalid JSON string will be guarded by the form field validation
            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
            customData && isJsonObject(customData) && { customData: JSON.parse(customData) }
          ),
          isAdmin,
        }
      ),
      ...cond(
        protectedAppMetadata && {
          protectedAppMetadata: parseProtectedAppMetadataToPayload(protectedAppMetadata),
        }
      ),
    };
  },
};
