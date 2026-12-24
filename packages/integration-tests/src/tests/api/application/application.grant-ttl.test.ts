import { ApplicationType } from '@logto/schemas';

import {
  createApplication,
  deleteApplication,
  getApplication,
  updateApplication,
} from '#src/api/index.js';
import { expectRejects } from '#src/helpers/index.js';
import { generateTestName } from '#src/utils.js';

describe('application grantTtlInDays', () => {
  it('should create application with grantTtlInDays and fetch it', async () => {
    const application = await createApplication(generateTestName(), ApplicationType.Traditional, {
      customClientMetadata: {
        refreshTokenTtlInDays: 30,
        grantTtlInDays: 7,
      },
    });

    try {
      expect(application.customClientMetadata.grantTtlInDays).toBe(7);
      expect(application.customClientMetadata.refreshTokenTtlInDays).toBe(30);

      const fetched = await getApplication(application.id);
      expect(fetched.customClientMetadata.grantTtlInDays).toBe(7);
      expect(fetched.customClientMetadata.refreshTokenTtlInDays).toBe(30);
    } finally {
      await deleteApplication(application.id);
    }
  });

  it('should update grantTtlInDays and clear it when omitted', async () => {
    const application = await createApplication(generateTestName(), ApplicationType.Traditional, {
      customClientMetadata: { grantTtlInDays: 1 },
    });

    try {
      expect(application.customClientMetadata.grantTtlInDays).toBe(1);

      await updateApplication(application.id, {
        customClientMetadata: { grantTtlInDays: 365 },
      });

      const updated = await getApplication(application.id);
      expect(updated.customClientMetadata.grantTtlInDays).toBe(365);

      await updateApplication(application.id, {
        customClientMetadata: { refreshTokenTtlInDays: 14 },
      });

      const cleared = await getApplication(application.id);
      expect(cleared.customClientMetadata.grantTtlInDays).toBeUndefined();
      expect(cleared.customClientMetadata.refreshTokenTtlInDays).toBe(14);
    } finally {
      await deleteApplication(application.id);
    }
  });

  it('should reject invalid grantTtlInDays values with 400', async () => {
    const application = await createApplication(generateTestName(), ApplicationType.Traditional);

    try {
      await Promise.all(
        [0, -1, 366, 1.5, '30'].flatMap((invalidValue) => [
          expectRejects(
            createApplication(generateTestName(), ApplicationType.Traditional, {
              // @ts-expect-error Testing runtime validation for invalid grantTtlInDays values
              customClientMetadata: { grantTtlInDays: invalidValue },
            }),
            { code: 'guard.invalid_input', status: 400 }
          ),
          expectRejects(
            updateApplication(application.id, {
              // @ts-expect-error Testing runtime validation for invalid grantTtlInDays values
              customClientMetadata: { grantTtlInDays: invalidValue },
            }),
            { code: 'guard.invalid_input', status: 400 }
          ),
        ])
      );
    } finally {
      await deleteApplication(application.id);
    }
  });
});
