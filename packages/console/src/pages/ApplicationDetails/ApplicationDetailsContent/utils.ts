import {
  ApplicationType,
  customClientMetadataDefault,
  type ApplicationResponse,
} from '@logto/schemas';
import { cond, conditional, type DeepPartial } from '@silverhand/essentials';

import { isDevFeaturesEnabled } from '@/consts/env';
import { isJsonObject } from '@/utils/json';

// Management API retrieval of stored provider access tokens.
export const shouldShowProviderTokenAccessTab = (
  application: Pick<ApplicationResponse, 'type' | 'isThirdParty'>,
  isDevFeaturesEnabled: boolean
) =>
  isDevFeaturesEnabled &&
  application.type === ApplicationType.MachineToMachine &&
  !application.isThirdParty;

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
  toRequestPayload: (data: ApplicationForm): DeepPartial<ApplicationResponse> => {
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
            // DEV: Customizable grant TTL per application. Hidden fields can retain saved values.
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
