import { createMockUtils } from '@logto/shared/esm';

import { createMockProvider } from '#src/test-utils/oidc-provider.js';

const { jest } = import.meta;
const { mockEsm } = createMockUtils(jest);

const { getInteractionFromProviderByJti, assignResultToInteraction } = mockEsm(
  '#src/oidc/interaction.js',
  () => ({
    getInteractionFromProviderByJti: jest.fn(),
    assignResultToInteraction: jest.fn(),
  })
);

const { assignConnectorSessionResultViaJti } = await import('./saml-assertion-handler.js');

const provider = createMockProvider();
const extractedRawProfile = { id: 'foo' };

const assignToStoredSession = async (connectorSession: Record<string, unknown>) => {
  getInteractionFromProviderByJti.mockResolvedValueOnce({ result: { connectorSession } });

  return assignConnectorSessionResultViaJti('jti', provider, { extractedRawProfile }, 'connector');
};

describe('assignConnectorSessionResultViaJti', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should refuse a session created by another connector', async () => {
    await expect(assignToStoredSession({ connectorId: 'another-connector' })).rejects.toMatchObject(
      { status: 404, code: 'session.connector_validation_session_not_found' }
    );

    expect(assignResultToInteraction).not.toBeCalled();
  });

  it('should merge into a session created by the same connector', async () => {
    await assignToStoredSession({ connectorId: 'connector', state: 'state' });

    expect(assignResultToInteraction).toBeCalledWith(expect.anything(), {
      connectorSession: { connectorId: 'connector', state: 'state', extractedRawProfile },
    });
  });
});
