import {
  ApplicationType,
  applicationSignInExperienceGuard,
  buildBuiltInApplicationDataForTenant,
  type ConsentInfoResponse,
  isBuiltInApplicationId,
  publicApplicationGuard,
} from '@logto/schemas';
import { conditional, conditionalString } from '@silverhand/essentials';
import { errors, type Provider } from 'oidc-provider';

import type Queries from '#src/tenants/Queries.js';
import assertThat from '#src/utils/assert-that.js';

const { InvalidClient } = errors;

/**
 * Resolve the application display metadata shown on the consent screen.
 *
 * CIMD clients are unregistered: display data comes from the provider-resolved metadata
 * document (cache-backed) instead of the applications table, and no application-level
 * sign-in experience or device-flow variant exists for them.
 */
export const getConsentApplicationDisplayData = async ({
  provider,
  queries,
  clientId,
  treatAsCimdClient,
}: {
  provider: Provider;
  queries: Queries;
  clientId: string;
  treatAsCimdClient: boolean;
}): Promise<{
  application: ConsentInfoResponse['application'];
  isDeviceFlowApplication: boolean;
  isThirdParty: boolean;
}> => {
  if (treatAsCimdClient) {
    const client = await provider.Client.find(clientId);
    assertThat(client, new InvalidClient('client must be available'));

    /**
     * The document's `client_name` is fully controlled by the remote, unregistered client,
     * so it must never be the page's only identity signal (CIMD draft-02 §8.5) — the
     * unforgeable identifier URL rides in `id` for the consent page to render beside it.
     *
     * `client_name` is optional in the document and the provider neither requires nor
     * defaults it, so an absent name stays absent: it empties rather than borrowing another
     * value, and the consent page owns what to show in its place.
     */
    return {
      application: {
        id: clientId,
        name: conditionalString(client.clientName),
        termsOfUseUrl: client.tosUri,
        privacyPolicyUrl: client.policyUri,
        ...conditional(client.logoUri && { branding: { logoUrl: client.logoUri } }),
      },
      isDeviceFlowApplication: false,
      isThirdParty: true,
    };
  }

  const application = isBuiltInApplicationId(clientId)
    ? buildBuiltInApplicationDataForTenant('', clientId)
    : await queries.applications.findApplicationById(clientId);

  const applicationSignInExperience =
    await queries.applicationSignInExperiences.safeFindSignInExperienceByApplicationId(clientId);

  return {
    // Merge the public application data and application sign-in-experience data
    application: {
      ...publicApplicationGuard.parse(application),
      ...conditional(
        applicationSignInExperience &&
          applicationSignInExperienceGuard.parse(applicationSignInExperience)
      ),
    },
    isDeviceFlowApplication:
      application.type === ApplicationType.Native &&
      Boolean(application.customClientMetadata.isDeviceFlow),
    isThirdParty: application.isThirdParty,
  };
};
