/**
 * @file With a managed SMS connector, compares what a client sees for a registered and an
 * unregistered phone number in the flows that skip delivery for unregistered ones.
 */
import { defaultConnectorMethods } from '@logto/cli/lib/connector/index.js';
import {
  ConnectorError,
  ConnectorErrorCodes,
  ConnectorType,
  HostedMessagingError,
  HostedMessagingErrorReason,
  type ManagedVerification,
} from '@logto/connector-kit';
import {
  InteractionEvent,
  LogResult,
  type Passcode,
  SentinelDecision,
  SignInIdentifier,
  VerificationType,
} from '@logto/schemas';

import { mockConnector, mockMetadata, mockSignInExperience } from '#src/__mocks__/index.js';
import { EnvSet } from '#src/env-set/index.js';
import { type ConnectorLibrary } from '#src/libraries/connector.js';
import { createPasscodeLibrary } from '#src/libraries/passcode.js';
import type Libraries from '#src/tenants/Libraries.js';
import { MockQueries } from '#src/test-utils/tenant.js';

import {
  createNewCodeVerificationRecord,
  createSubjectCodeVerificationRecord,
  getTemplateTypeByEvent,
} from '../classes/verifications/code-verification.js';
import { type ExperienceInteractionRouterContext } from '../types.js';

import { sendCode, verifyCode } from './verification-code-helpers.js';

const { jest } = import.meta;

const registered = '14155550100';
const unregistered = '14155550199';
const providerCode = '246810';
const minute = 60 * 1000;

/** Like Logto SMS: one valid code per phone number, and 5 sends per phone number. */
const createManagedVerification = () => {
  const sent: Array<{ to: string; reference: string }> = [];

  return {
    limits: { expirationDuration: 600, maxRetryAttempts: 4 },
    send: jest.fn<ReturnType<ManagedVerification['send']>, Parameters<ManagedVerification['send']>>(
      async ({ to }) => {
        if (sent.filter((item) => item.to === to).length >= 5) {
          throw new ConnectorError(ConnectorErrorCodes.RateLimitExceeded);
        }

        const reference = `reference_${sent.length}`;
        // eslint-disable-next-line @silverhand/fp/no-mutating-methods -- in-memory provider state
        sent.push({ to, reference });

        return { reference };
      }
    ),
    check: jest.fn<
      ReturnType<ManagedVerification['check']>,
      Parameters<ManagedVerification['check']>
    >(async ({ to, code, reference }) => {
      const latest = sent.findLast((item) => item.to === to);

      if (latest?.reference !== reference) {
        return 'expired';
      }

      return code === providerCode ? 'approved' : 'incorrect';
    }),
  };
};

const createPasscodeStore = () => {
  const rows = new Map<string, Passcode>();
  const update = (id: string, data: Partial<Passcode>) => {
    const row = rows.get(id);

    if (!row) {
      return null;
    }

    const updated = { ...row, ...data };
    rows.set(id, updated);

    return updated;
  };
  const findByJti = (jti: string) =>
    [...rows.values()].filter((row) => row.interactionJti === jti && !row.consumed);

  return {
    getPasscodeByJti: (jti: string) => findByJti(jti)[0] ?? null,
    findUnconsumedPasscodesByJtiAndType: async (jti: string) => findByJti(jti),
    findUnconsumedPasscodeByJtiAndType: async (jti: string) => findByJti(jti)[0] ?? null,
    insertPasscode: async (data: Partial<Passcode> & { id: string }) => {
      const row: Passcode = {
        tenantId: 'fake_tenant',
        interactionJti: null,
        type: '',
        code: null,
        phone: null,
        email: null,
        consumed: false,
        tryCount: 0,
        createdAt: Date.now(),
        connectorId: null,
        verificationReference: null,
        ...data,
      };
      rows.set(row.id, row);

      return row;
    },
    consumePasscode: async (id: string) => update(id, { consumed: true }),
    increasePasscodeTryCount: async (id: string, maxTryCount: number) => {
      const tryCount = rows.get(id)?.tryCount ?? 0;

      return tryCount < maxTryCount ? update(id, { tryCount: tryCount + 1 }) : null;
    },
    setPasscodeVerificationReference: async (
      id: string,
      connectorId: string,
      verificationReference: string
    ) => update(id, { code: null, connectorId, verificationReference }),
  };
};

/** The client can tell responses apart only by the error code. */
const getResponse = async (request: Promise<unknown>) => {
  try {
    await request;
    return 'ok';
  } catch (error: unknown) {
    if (error instanceof Error && 'code' in error) {
      return error.code;
    }
    throw error;
  }
};

const setup = (
  event: InteractionEvent,
  {
    isRegistrationDisabled = true,
    subjectUserId,
    identifiedUserId,
  }: {
    isRegistrationDisabled?: boolean;
    subjectUserId?: string;
    identifiedUserId?: string;
  } = {}
) => {
  const managedVerification = createManagedVerification();
  const connector = {
    ...defaultConnectorMethods,
    type: ConnectorType.Sms,
    metadata: mockMetadata,
    dbEntry: mockConnector,
    managedVerification,
  };
  const activities: string[] = [];
  const passcodes = createPasscodeStore();
  const queries = new MockQueries({
    // @ts-expect-error Only the queries of session-based flows are required in these tests.
    passcodes,
    signInExperiences: {
      findDefaultSignInExperience: async () => ({
        ...mockSignInExperience,
        // Differs from the limits of the connector, which must apply instead
        verificationCodePolicy: { expirationDuration: 3600, maxRetryAttempts: 10 },
      }),
    },
    users: {
      hasUserWithNormalizedPhone: async (phone: string) => phone === registered,
    },
    sentinelActivities: {
      countActivities: async ({ targetHash }: { targetHash: string }) =>
        activities.filter((hash) => hash === targetHash).length,
      insertActivity: async ({ targetHash }: { targetHash: string }) => {
        // eslint-disable-next-line @silverhand/fp/no-mutating-methods -- in-memory table
        activities.push(targetHash);
      },
    },
    logtoConfigs: { getMessageRateLimitOverride: async () => null },
  });

  const connectors = {
    getMessageConnector: async () => connector,
    getLogtoConnectors: async () => [connector],
  } as unknown as ConnectorLibrary;

  const libraries = {
    passcodes: createPasscodeLibrary(queries, connectors),
  } as unknown as Libraries;
  const appendLog = jest.fn();

  const createSession = (phone: string, sessionEvent = event) => {
    const identifier = { type: SignInIdentifier.Phone, value: phone } as const;
    const record = subjectUserId
      ? createSubjectCodeVerificationRecord(libraries, queries, identifier, {
          userId: subjectUserId,
        })
      : createNewCodeVerificationRecord(
          libraries,
          queries,
          identifier,
          getTemplateTypeByEvent(sessionEvent)
        );

    const ctx = {
      request: { ip: '127.0.0.1' },
      createLog: () => ({ append: appendLog }),
      appendExceptionHookContext: jest.fn(),
      experienceInteraction: {
        interactionEvent: sessionEvent,
        ...(identifiedUserId && { identifiedUserId }),
        setVerificationRecord: jest.fn(),
        save: jest.fn(),
        getVerificationRecordByTypeAndId: () => record,
        signInExperienceValidator: { isRegistrationDisabled: async () => isRegistrationDisabled },
      },
    } as unknown as ExperienceInteractionRouterContext;

    return {
      id: record.id,
      send: async () =>
        getResponse(
          sendCode({
            identifier,
            interactionEvent: sessionEvent,
            createVerificationRecord: () => record,
            libraries,
            queries,
            ctx,
          })
        ),
      verify: async (code: string) =>
        getResponse(
          verifyCode({
            verificationId: record.id,
            code,
            identifier,
            verificationType: VerificationType.PhoneVerificationCode,
            sentinel: { reportActivity: async () => [SentinelDecision.Allowed, 0] },
            queries,
            ctx,
          })
        ),
    };
  };

  return { managedVerification, passcodes, createSession, appendLog };
};

const repeat = async (times: number, run: () => Promise<unknown>): Promise<unknown[]> =>
  times === 0 ? [] : [await run(), ...(await repeat(times - 1, run))];

const { isDevFeaturesEnabled } = EnvSet.values;

beforeEach(() => {
  Reflect.set(EnvSet.values, 'isDevFeaturesEnabled', true);
});

afterEach(() => {
  Reflect.set(EnvSet.values, 'isDevFeaturesEnabled', isDevFeaturesEnabled);
  jest.restoreAllMocks();
});

describe.each([InteractionEvent.ForgotPassword, InteractionEvent.SignIn])(
  'managed SMS codes in %s',
  (event) => {
    it('sends only to the registered number', async () => {
      const { managedVerification, createSession } = setup(event);

      await expect(createSession(unregistered).send()).resolves.toBe('ok');
      expect(managedVerification.send).not.toHaveBeenCalled();

      const session = createSession(registered);
      await expect(session.send()).resolves.toBe('ok');
      await expect(session.verify(providerCode)).resolves.toBe('ok');
    });

    it('stores no code for a skipped send', async () => {
      const { passcodes, createSession } = setup(event);
      const session = createSession(unregistered);

      await expect(session.send()).resolves.toBe('ok');
      expect(passcodes.getPasscodeByJti(session.id)?.code).toBeNull();
    });

    describe.each([
      ['registered', registered],
      ['unregistered', unregistered],
    ])('for a phone number that is %s', (_, phone) => {
      it('rejects wrong and malformed codes, and stops after 4 checks', async () => {
        const session = setup(event).createSession(phone);
        await session.send();

        await expect(session.verify('000000')).resolves.toBe('verification_code.code_mismatch');
        await expect(session.verify('abc')).resolves.toBe('verification_code.code_mismatch');
        await expect(repeat(3, async () => session.verify('000000'))).resolves.toEqual([
          'verification_code.code_mismatch',
          'verification_code.code_mismatch',
          'verification_code.exceed_max_try',
        ]);
      });

      it('expires after 10 minutes', async () => {
        const session = setup(event).createSession(phone);
        await session.send();
        const now = Date.now();

        jest.spyOn(Date, 'now').mockReturnValue(now + 9 * minute);
        await expect(session.verify('000000')).resolves.toBe('verification_code.code_mismatch');
        jest.spyOn(Date, 'now').mockReturnValue(now + 11 * minute);
        await expect(session.verify('000000')).resolves.toBe('verification_code.expired');
      });

      it('rejects the code of a session after another session sends', async () => {
        const { createSession } = setup(event);
        const first = createSession(phone);
        await first.send();
        await createSession(phone).send();

        await expect(first.verify(providerCode)).resolves.toBe('verification_code.code_mismatch');
      });

      it('responds the same after the connector refuses the 6th send, up to the 11th', async () => {
        const { createSession } = setup(event);

        await expect(repeat(11, async () => createSession(phone).send())).resolves.toEqual([
          ...Array.from({ length: 10 }).fill('ok'),
          'request.message_rate_limited',
        ]);
      });

      it('hides a refused send in another flow after the provider cap is used', async () => {
        const { createSession } = setup(event);

        await expect(repeat(5, async () => createSession(phone).send())).resolves.toEqual(
          Array.from({ length: 5 }).fill('ok')
        );
        await expect(createSession(phone, InteractionEvent.Register).send()).resolves.toBe('ok');
      });

      it('checks a refused code like a skipped one', async () => {
        const { managedVerification, createSession } = setup(event);
        managedVerification.send.mockRejectedValue(
          new HostedMessagingError({ reason: HostedMessagingErrorReason.InsufficientBalance })
        );
        const session = createSession(phone);

        await expect(session.send()).resolves.toBe('ok');
        await expect(repeat(5, async () => session.verify('000000'))).resolves.toEqual([
          ...Array.from({ length: 4 }).fill('verification_code.code_mismatch'),
          'verification_code.exceed_max_try',
        ]);
      });
    });

    it('writes the reason of a refused send to the audit log', async () => {
      const { managedVerification, createSession, appendLog } = setup(event);
      managedVerification.send.mockRejectedValue(
        new HostedMessagingError({ reason: HostedMessagingErrorReason.InsufficientBalance })
      );

      await createSession(registered).send();

      expect(appendLog).toHaveBeenCalledWith({
        result: LogResult.Error,
        error: { message: 'HostedMessagingError: insufficient_balance' },
      });
    });

    it('still returns an outage', async () => {
      const { managedVerification, createSession } = setup(event);
      managedVerification.send.mockRejectedValue(new ConnectorError(ConnectorErrorCodes.General));

      await expect(createSession(registered).send()).resolves.toBe(ConnectorErrorCodes.General);
    });
  }
);

it.each([
  ['registration is enabled', { isRegistrationDisabled: false }],
  ['the session is identified', { identifiedUserId: 'subject' }],
])('hides a refused sign-in send when %s', async (_, options) => {
  const { managedVerification, createSession } = setup(InteractionEvent.SignIn, options);
  managedVerification.send.mockRejectedValue(
    new HostedMessagingError({ reason: HostedMessagingErrorReason.InsufficientBalance })
  );

  await expect(createSession(registered).send()).resolves.toBe('ok');
});

it('hides a refused register send', async () => {
  const { managedVerification, createSession } = setup(InteractionEvent.Register);
  managedVerification.send.mockRejectedValue(
    new HostedMessagingError({ reason: HostedMessagingErrorReason.InsufficientBalance })
  );

  await expect(createSession(registered).send()).resolves.toBe('ok');
});

it('returns a refused sign-in send when the code is for the authenticated subject', async () => {
  const { managedVerification, createSession } = setup(InteractionEvent.SignIn, {
    subjectUserId: 'subject',
  });
  managedVerification.send.mockRejectedValue(
    new HostedMessagingError({ reason: HostedMessagingErrorReason.InsufficientBalance })
  );

  await expect(createSession(registered).send()).resolves.toBe(
    ConnectorErrorCodes.UsageLimitExceeded
  );
});
