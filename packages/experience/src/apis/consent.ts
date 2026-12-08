import { type ConsentInfoResponse, type OrganizationConsentScopesResponse } from '@logto/schemas';

import api from './api';

export type ConsentOptions = {
  organizationConsent?: boolean;
};

export const consent = async (organizationId?: string, options?: ConsentOptions) => {
  type Response = {
    redirectTo: string;
  };

  return api
    .post('/api/interaction/consent', {
      json: {
        organizationIds: organizationId && [organizationId],
        ...(options?.organizationConsent !== undefined && {
          organizationConsent: options.organizationConsent,
        }),
      },
    })
    .json<Response>();
};

export const getConsentInfo = async () => {
  return api.get('/api/interaction/consent').json<ConsentInfoResponse>();
};

export const getOrganizationConsentScopes = async (organizationId: string) => {
  return api
    .get(`/api/interaction/consent/organizations/${encodeURIComponent(organizationId)}`)
    .json<OrganizationConsentScopesResponse>();
};
