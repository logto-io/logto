import { createMockProvider } from '#src/test-utils/oidc-provider.js';

import { assignResultToInteraction } from './interaction.js';

const { jest } = import.meta;

describe('assignResultToInteraction', () => {
  it('should not merge the last submission', async () => {
    const save = jest.fn();
    const { interactionDetails } = createMockProvider(
      jest.fn().mockResolvedValue({
        exp: Math.floor(Date.now() / 1000) + 60,
        lastSubmission: { userId: 'last_user' },
        save,
      })
    );

    const interaction = await interactionDetails({} as never, {} as never);

    await assignResultToInteraction(interaction, { interactionEvent: 'Register' });

    expect(interaction.result).toEqual({ interactionEvent: 'Register' });
    expect(save).toHaveBeenCalled();
  });
});
