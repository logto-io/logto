import { createMockProvider } from '#src/test-utils/oidc-provider.js';
import { createContextWithRouteParameters } from '#src/utils/test-utils.js';

import {
  assignSingleSignOnSessionResult,
  getSingleSignOnSessionResult,
} from './single-sign-on-session.js';
import { assignConnectorSessionResult, getConnectorSessionResult } from './social-verification.js';

const { jest } = import.meta;

const connectorSession = {
  connectorId: 'connector_id',
  redirectUri: 'https://logto.dev/callback',
  state: 'state',
};

describe('connector session in the interaction result', () => {
  const ctx = createContextWithRouteParameters();

  it.each([
    {
      name: 'assignConnectorSessionResult',
      update: assignConnectorSessionResult,
      expected: { interactionEvent: 'Register', connectorSession },
    },
    {
      name: 'assignSingleSignOnSessionResult',
      update: assignSingleSignOnSessionResult,
      expected: { interactionEvent: 'Register', connectorSession },
    },
    {
      name: 'getConnectorSessionResult',
      update: async (...[ctx, provider]: Parameters<typeof assignConnectorSessionResult>) =>
        getConnectorSessionResult(ctx, provider, connectorSession.connectorId),
      expected: { interactionEvent: 'Register' },
    },
    {
      name: 'getSingleSignOnSessionResult',
      update: getSingleSignOnSessionResult,
      expected: { interactionEvent: 'Register' },
    },
  ])('$name should not merge the last submission', async ({ update, expected }) => {
    const provider = createMockProvider(
      jest.fn().mockResolvedValue({ result: { interactionEvent: 'Register', connectorSession } })
    );

    await update(ctx, provider, connectorSession);

    expect(provider.interactionResult).toHaveBeenCalledWith(ctx.req, ctx.res, expected, {
      mergeWithLastSubmission: false,
    });
  });
});
