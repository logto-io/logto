import { type ApprovedScopes, type ConsentInfoResponse } from '@logto/schemas';

import api from './api';

export const consent = async (
  organizationId?: string,
  options?: { organizationConsent: true; approvedScopes: ApprovedScopes }
) => {
  type Response = {
    redirectTo: string;
  };

  return api
    .post('/api/interaction/consent', {
      json: {
        organizationIds: organizationId && [organizationId],
        ...options,
      },
    })
    .json<Response>();
};

export const getConsentInfo = async () => {
  return api.get('/api/interaction/consent').json<ConsentInfoResponse>();
};
