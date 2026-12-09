/* eslint-disable max-lines -- Action runtime, policy, and audit behavior share the same library setup. */
import { appInsights } from '@logto/app-insights/node';
import {
  action,
  InteractionEvent,
  LogResult,
  LogtoActionKey,
  MfaFactor,
  SignInIdentifier,
  VerificationType,
} from '@logto/schemas';

import { EnvSet } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import { createMockLogContext } from '#src/test-utils/koa-audit-log.js';

import { actionMetricNames, type ActionTelemetryProperties } from './action-telemetry.js';
import { getActionExecutionErrorPolicyDecision, ActionLibrary } from './action.js';
import type { ActionExecutionErrorFallback, ActionExecutionErrorPolicyDecision } from './action.js';
import type { CloudConnectionLibrary } from './cloud-connection.js';
import type { LogtoConfigLibrary } from './logto-config.js';
import type { SubscriptionLibrary } from './subscription.js';

const { jest } = import.meta;

const getAction = jest.fn() as jest.MockedFunction<LogtoConfigLibrary['getAction']>;
const getSubscriptionData = jest.fn() as jest.MockedFunction<
  SubscriptionLibrary['getSubscriptionData']
>;
const trackMetric = jest.fn();
const originalAppInsightsClient = appInsights.client;

const expectActionMetrics = (properties: ActionTelemetryProperties) => {
  expect(trackMetric).toHaveBeenCalledTimes(2);
  expect(trackMetric).toHaveBeenNthCalledWith(1, {
    name: actionMetricNames.executionCount,
    value: 1,
    properties,
  });
  expect(trackMetric).toHaveBeenNthCalledWith(2, {
    name: actionMetricNames.executionDuration,
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- Jest asymmetric matcher is typed as `any`.
    value: expect.any(Number),
    properties,
  });
};

const createLibrary = (tenantId = 'tenant_id') =>
  new ActionLibrary(
    tenantId,
    { getAction } as unknown as LogtoConfigLibrary,
    { getSubscriptionData } as unknown as SubscriptionLibrary,
    {} as CloudConnectionLibrary
  );

const originalIsCloud = EnvSet.values.isCloud;

const setIsCloud = (isCloud: boolean) => {
  // eslint-disable-next-line @silverhand/fp/no-mutation -- Toggle EnvSet for Cloud/local selection tests.
  (EnvSet.values as { isCloud: boolean }).isCloud = isCloud;
};

type RunActionInput<Event> = {
  key: LogtoActionKey;
} & ({ event: Event } | { getEvent: () => Promise<Event> });

const acceptResult = (result: unknown) => ({ result });

describe('ActionLibrary', () => {
  const library = createLibrary();
  const { createLog, mockAppend } = createMockLogContext();
  const runAction = async <Event>(input: RunActionInput<Event>) =>
    library.runAction({ ...input, auditContext: { createLog }, validateResult: acceptResult });

  beforeEach(() => {
    // eslint-disable-next-line @silverhand/fp/no-mutation -- Provide an AppInsights client for metric assertions.
    appInsights.client = {
      trackMetric,
      trackException: jest.fn(),
    } as unknown as NonNullable<typeof appInsights.client>;
    getSubscriptionData.mockResolvedValue({
      quota: {
        actionsEnabled: true,
      },
    } as Awaited<ReturnType<SubscriptionLibrary['getSubscriptionData']>>);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
    // eslint-disable-next-line @silverhand/fp/no-mutation -- Restore the shared AppInsights singleton.
    appInsights.client = originalAppInsightsClient;
    setIsCloud(originalIsCloud);
  });

  it('loads action config and runs the enabled script on the local runner', async () => {
    const getEvent = jest.fn().mockResolvedValue({
      key: LogtoActionKey.PostSignIn,
      interactionEvent: 'SignIn',
      user: {
        id: 'foo',
        name: 'Foo',
      },
    });
    getAction.mockResolvedValueOnce({
      enabled: true,
      environmentVariables: {
        NAME_SUFFIX: ' updated',
      },
      script: `
        const runAction = ({ event, environmentVariables, api }) => ({
          action: 'updateUser',
          user: {
            name: event.user.name + environmentVariables.NAME_SUFFIX,
          },
          apiType: typeof api,
        });
      `,
    });

    await expect(
      runAction({
        key: LogtoActionKey.PostSignIn,
        getEvent,
      })
    ).resolves.toEqual({
      action: 'updateUser',
      user: {
        name: 'Foo updated',
      },
      apiType: 'undefined',
    });

    expect(getAction).toHaveBeenCalledWith(LogtoActionKey.PostSignIn);
    expect(getEvent).toHaveBeenCalledTimes(1);
    expect(createLog).toHaveBeenCalledTimes(1);
    expect(createLog).toHaveBeenCalledWith('Action.PostSignIn', { independent: true });
    expect(mockAppend).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        tenantId: 'tenant_id',
        actionType: LogtoActionKey.PostSignIn,
        runtimeLocation: 'local',
        onExecutionError: 'block',
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- Jest asymmetric matcher is typed as `any`.
        event: expect.objectContaining({ key: LogtoActionKey.PostSignIn }),
      })
    );
    expect(mockAppend).toHaveBeenNthCalledWith(2, {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- Jest asymmetric matcher is typed as `any`.
      durationMs: expect.any(Number),
      action: 'updateUser',
      decision: 'updateUser',
      actionResult: {
        passwordVerified: false,
        userFields: ['name'],
        unknownFieldCount: 0,
      },
    });
    expectActionMetrics({
      actionType: 'PostSignIn',
      runtimeLocation: 'local',
      outcome: 'success',
      action: 'updateUser',
    });
  });

  it.each([
    ['invalid', LogtoActionKey.PostFirstFactorVerification, 'createUser'],
    ['invalid', LogtoActionKey.PostFirstFactorVerification, 'updateUser'],
    ['noop', LogtoActionKey.PostSignIn, 'updateUser'],
  ] as const)(
    'records a %s decision for %s results that declare %s without its effect',
    async (decision, key, resultAction) => {
      getAction.mockResolvedValueOnce({
        enabled: true,
        script: `const runAction = () => ({ action: "${resultAction}" });`,
      });

      await expect(runAction({ key, event: {} })).resolves.toEqual({ action: resultAction });

      expect(mockAppend).toHaveBeenNthCalledWith(2, {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- Jest asymmetric matcher is typed as `any`.
        durationMs: expect.any(Number),
        decision,
        actionResult: {
          passwordVerified: false,
          userFields: [],
          unknownFieldCount: 0,
        },
      });
    }
  );

  it('emits no-op metrics for a PostSignIn result without a user patch', async () => {
    getAction.mockResolvedValueOnce({
      enabled: true,
      script: 'const runAction = () => ({ action: "updateUser" });',
    });

    await expect(
      runAction({
        key: LogtoActionKey.PostSignIn,
        event: {},
      })
    ).resolves.toEqual({ action: 'updateUser' });

    expectActionMetrics({
      actionType: 'PostSignIn',
      runtimeLocation: 'local',
      outcome: 'noop',
      action: 'noop',
    });
  });

  it('emits fallback metrics when a P1 script declines with an empty result', async () => {
    getAction.mockResolvedValueOnce({
      enabled: true,
      script: 'const runAction = () => ({});',
    });

    await expect(
      runAction({
        key: LogtoActionKey.PostFirstFactorVerification,
        event: {},
      })
    ).resolves.toEqual({});

    expectActionMetrics({
      actionType: 'PostFirstFactorVerification',
      runtimeLocation: 'local',
      outcome: 'fallback',
      action: 'noop',
    });
  });

  it('emits invalid-result metrics when a P1 script does not verify the password', async () => {
    const result = {
      action: 'createUser',
      user: {},
      passwordVerified: false,
    };
    getAction.mockResolvedValueOnce({
      enabled: true,
      script: 'const runAction = () => ({});',
    });
    jest.spyOn(library, 'executeScript').mockResolvedValueOnce(result);

    await expect(
      runAction({
        key: LogtoActionKey.PostFirstFactorVerification,
        event: { user: null },
      })
    ).resolves.toEqual(result);

    expectActionMetrics({
      actionType: 'PostFirstFactorVerification',
      runtimeLocation: 'local',
      outcome: 'invalidResult',
      action: 'noop',
    });
  });

  it('emits invalid-result metrics when a P1 result changes the sign-in identifier', async () => {
    const result = {
      action: 'createUser',
      user: { primaryEmail: 'changed@example.com' },
      passwordVerified: true,
    };
    getAction.mockResolvedValueOnce({
      enabled: true,
      script: 'const runAction = () => ({});',
    });
    jest.spyOn(library, 'executeScript').mockResolvedValueOnce(result);

    await expect(
      runAction({
        key: LogtoActionKey.PostFirstFactorVerification,
        event: {
          identifier: { type: SignInIdentifier.Email, value: 'original@example.com' },
          user: null,
        },
      })
    ).resolves.toEqual(result);

    expectActionMetrics({
      actionType: 'PostFirstFactorVerification',
      runtimeLocation: 'local',
      outcome: 'invalidResult',
      action: 'noop',
    });
  });

  it('keeps action behavior unchanged when metric tracking fails', async () => {
    const result = { action: 'updateUser', user: { name: 'updated' } };
    getAction.mockResolvedValueOnce({
      enabled: true,
      script: 'const runAction = () => ({});',
    });
    jest.spyOn(library, 'executeScript').mockResolvedValueOnce(result);
    trackMetric
      .mockImplementationOnce(() => {
        throw new Error('Metric client unavailable');
      })
      .mockImplementationOnce(() => {
        throw new Error('Metric client unavailable');
      });

    await expect(
      runAction({
        key: LogtoActionKey.PostSignIn,
        event: {},
      })
    ).resolves.toEqual(result);

    expect(trackMetric).toHaveBeenCalledTimes(2);
  });

  it('writes a projected P1 audit entry without credentials or user patch values', async () => {
    const script = 'const privateActionScript = true;';
    const environmentSecret = 'environment-secret-value';
    const password = 'plain-text-password';
    const eventSecret = 'event-secret-value';
    const apiKey = 'api-key-value';
    const accessToken = 'access-token-value';
    const nestedPatchEmail = 'nested-patch@example.com';
    const eventUsername = 'jane-private-username';
    const eventPhone = '+15551234567';
    const event = {
      key: LogtoActionKey.PostFirstFactorVerification,
      interactionEvent: InteractionEvent.SignIn,
      verificationType: VerificationType.Password,
      identifier: { type: SignInIdentifier.Email, value: 'jane@example.com' },
      user: { id: 'user-id', username: eventUsername, primaryPhone: eventPhone },
      password,
      nested: {
        secret: eventSecret,
      },
      credentials: {
        apiKey,
        accessToken,
      },
      echoed: `${script} ${environmentSecret} ${password}`,
    };
    const result = {
      action: 'updateUser',
      passwordVerified: true,
      user: {
        primaryEmail: 'jane@example.com',
        customData: {
          secret: 'returned-patch-secret',
        },
      },
      nested: [{ User: { primaryEmail: nestedPatchEmail } }],
      note: environmentSecret,
    };

    getAction.mockResolvedValueOnce({
      enabled: true,
      script,
      environmentVariables: {
        API_TOKEN: environmentSecret,
      },
    });
    jest.spyOn(library, 'executeScript').mockResolvedValueOnce(result);

    await expect(
      library.runAction({
        key: LogtoActionKey.PostFirstFactorVerification,
        event,
        auditContext: {
          createLog,
          sessionId: 'session-id',
          applicationId: 'application-id',
          userId: 'user-id',
        },
        validateResult: acceptResult,
      })
    ).resolves.toEqual(result);

    expect(createLog).toHaveBeenCalledWith(
      `${action.prefix}.${action.Type.PostFirstFactorVerification}`,
      { independent: true }
    );
    expect(mockAppend).toHaveBeenNthCalledWith(1, {
      sessionId: 'session-id',
      applicationId: 'application-id',
      userId: 'user-id',
      tenantId: 'tenant_id',
      actionType: LogtoActionKey.PostFirstFactorVerification,
      runtimeLocation: 'local',
      onExecutionError: 'block',
      event: {
        key: LogtoActionKey.PostFirstFactorVerification,
        interactionEvent: InteractionEvent.SignIn,
        verificationType: VerificationType.Password,
        identifier: { type: SignInIdentifier.Email, value: 'jane@example.com' },
        user: { id: 'user-id' },
      },
    });
    expect(mockAppend).toHaveBeenNthCalledWith(2, {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- Jest asymmetric matcher is typed as `any`.
      durationMs: expect.any(Number),
      action: 'updateUser',
      decision: 'updateUser',
      actionResult: {
        passwordVerified: true,
        userFields: ['primaryEmail', 'customData'],
        unknownFieldCount: 0,
      },
    });
    expectActionMetrics({
      actionType: 'PostFirstFactorVerification',
      runtimeLocation: 'local',
      outcome: 'success',
      action: 'updateUser',
    });

    const serializedAuditPayload = JSON.stringify(mockAppend.mock.calls);
    expect(serializedAuditPayload).not.toContain(script);
    expect(serializedAuditPayload).not.toContain(environmentSecret);
    expect(serializedAuditPayload).not.toContain(password);
    expect(serializedAuditPayload).not.toContain(eventSecret);
    expect(serializedAuditPayload).not.toContain(apiKey);
    expect(serializedAuditPayload).not.toContain(accessToken);
    expect(serializedAuditPayload).not.toContain(nestedPatchEmail);
    expect(serializedAuditPayload).not.toContain('returned-patch-secret');
    expect(serializedAuditPayload).not.toContain(eventUsername);
    expect(serializedAuditPayload).not.toContain(eventPhone);
  });

  it('normalizes untrusted result actions before writing audit summaries', async () => {
    const environmentSecret = 'environment-secret-action';
    const passwordStatusSecret = 'password-status-secret';
    getAction.mockResolvedValueOnce({
      enabled: true,
      script: 'const runAction = () => ({});',
      environmentVariables: { API_TOKEN: environmentSecret },
    });
    jest.spyOn(library, 'executeScript').mockResolvedValueOnce({
      action: environmentSecret,
      passwordVerified: passwordStatusSecret,
    });

    await runAction({ key: LogtoActionKey.PostSignIn, event: {} });

    expect(mockAppend).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        decision: 'invalid',
        actionResult: { passwordVerified: false, userFields: [], unknownFieldCount: 0 },
      })
    );
    expectActionMetrics({
      actionType: 'PostSignIn',
      runtimeLocation: 'local',
      outcome: 'invalidResult',
      action: 'noop',
    });
    expect(JSON.stringify(mockAppend.mock.calls)).not.toContain(environmentSecret);
    expect(JSON.stringify(mockAppend.mock.calls)).not.toContain(passwordStatusSecret);
  });

  it('records accessor-only effects as no-op without changing the action result', async () => {
    const result = {
      action: 'updateUser',
      get user(): never {
        throw new Error('Untrusted getter');
      },
    };
    getAction.mockResolvedValueOnce({
      enabled: true,
      script: 'const runAction = () => ({});',
    });
    jest.spyOn(library, 'executeScript').mockResolvedValueOnce(result);

    await expect(runAction({ key: LogtoActionKey.PostSignIn, event: {} })).resolves.toBe(result);
    expect(mockAppend).toHaveBeenNthCalledWith(2, {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- Jest asymmetric matcher is typed as `any`.
      durationMs: expect.any(Number),
      decision: 'noop',
      actionResult: '[unavailable]',
    });
  });

  it('records accepted results after the result summary', async () => {
    getAction.mockResolvedValueOnce({
      enabled: true,
      script: 'const runAction = () => ({ action: "updateUser", user: { name: "Jane" } });',
    });

    await runAction({ key: LogtoActionKey.PostSignIn, event: {} });

    expect(mockAppend).toHaveBeenCalledTimes(3);
    expect(mockAppend).toHaveBeenNthCalledWith(3, { validation: { outcome: 'accepted' } });
  });

  it('records why a result was rejected while keeping the requested decision', async () => {
    const leakedSecret = 'leaked-totp-secret';
    const validationError = new RequestError({ code: 'session.verification_failed', status: 400 });
    // Not part of the loggable shape: must be stripped before it reaches the log.
    const extraRejectionField: Record<string, unknown> = { secret: leakedSecret };
    getAction.mockResolvedValueOnce({
      enabled: true,
      script: `const runAction = () => ({ action: "updateUser", user: { name: "${leakedSecret}" } });`,
    });

    await expect(
      library.runAction({
        key: LogtoActionKey.PostSignIn,
        event: {},
        auditContext: { createLog },
        validateResult: () => ({
          error: validationError,
          rejection: {
            reason: 'invalid_mfa_verification',
            mfaVerification: { index: 1, type: MfaFactor.TOTP, reason: 'invalid_totp_secret' },
            ...extraRejectionField,
          },
        }),
      })
    ).rejects.toBe(validationError);

    expect(mockAppend).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ decision: 'updateUser' })
    );
    expect(mockAppend).toHaveBeenNthCalledWith(3, {
      result: LogResult.Error,
      validation: {
        outcome: 'rejected',
        reason: 'invalid_mfa_verification',
        mfaVerification: { index: 1, type: MfaFactor.TOTP, reason: 'invalid_totp_secret' },
      },
    });
    expect(JSON.stringify(mockAppend.mock.calls[2])).not.toContain(leakedSecret);
  });

  it('validates an absent result without writing a log when no action is enabled', async () => {
    const validateResult = jest.fn(() => ({ result: 'rejected-by-default' }));
    getAction.mockResolvedValueOnce({ enabled: false, script: '' });

    await expect(
      library.runAction({
        key: LogtoActionKey.PostFirstFactorVerification,
        event: {},
        auditContext: { createLog },
        validateResult,
      })
    ).resolves.toBe('rejected-by-default');

    expect(validateResult).toHaveBeenCalledWith();
    expect(createLog).not.toHaveBeenCalled();
  });

  it('does not run disabled actions', async () => {
    getAction.mockResolvedValueOnce({
      enabled: false,
      script: `
        const runAction = () => {
          throw new Error('should not run');
        };
      `,
    });

    await expect(
      runAction({
        key: LogtoActionKey.PostSignIn,
        event: {},
      })
    ).resolves.toBeUndefined();

    expect(createLog).not.toHaveBeenCalled();
    expect(trackMetric).not.toHaveBeenCalled();
  });

  it('does not run when the action lookup returns no config', async () => {
    const getEvent = jest.fn().mockResolvedValue({});

    await expect(
      runAction({
        key: LogtoActionKey.PostSignIn,
        getEvent,
      })
    ).resolves.toBeUndefined();

    expect(getEvent).not.toHaveBeenCalled();
    expect(createLog).not.toHaveBeenCalled();
    expect(trackMetric).not.toHaveBeenCalled();
  });

  it('does not run when action config is missing', async () => {
    const getEvent = jest.fn().mockResolvedValue({});
    getAction.mockRejectedValueOnce(
      new RequestError({
        code: 'entity.not_exists_with_id',
        status: 404,
      })
    );

    await expect(
      runAction({
        key: LogtoActionKey.PostSignIn,
        getEvent,
      })
    ).resolves.toBeUndefined();

    expect(getEvent).not.toHaveBeenCalled();
  });

  it('rethrows non-404 errors when loading action config', async () => {
    const requestError = new RequestError({
      code: 'entity.not_exists_with_id',
      status: 500,
    });
    getAction.mockRejectedValueOnce(requestError);

    await expect(
      runAction({
        key: LogtoActionKey.PostSignIn,
        event: {},
      })
    ).rejects.toBe(requestError);
  });

  it('does not run when actions quota is disabled', async () => {
    const getEvent = jest.fn().mockResolvedValue({});
    setIsCloud(true);
    getSubscriptionData.mockResolvedValueOnce({
      quota: {
        actionsEnabled: false,
      },
    } as Awaited<ReturnType<SubscriptionLibrary['getSubscriptionData']>>);
    getAction.mockResolvedValueOnce({
      enabled: true,
      script: `
        const runAction = () => {
          throw new Error('should not run');
        };
      `,
    });
    const executeScript = jest.spyOn(library, 'executeScript');
    const runScriptLocally = jest.spyOn(ActionLibrary, 'runScriptLocally');
    const runScriptRemotely = jest.spyOn(library, 'runScriptRemotely');

    await expect(
      runAction({
        key: LogtoActionKey.PostSignIn,
        getEvent,
      })
    ).resolves.toBeUndefined();

    expect(getEvent).not.toHaveBeenCalled();
    expect(executeScript).not.toHaveBeenCalled();
    expect(runScriptLocally).not.toHaveBeenCalled();
    expect(runScriptRemotely).not.toHaveBeenCalled();
    expect(getEvent).not.toHaveBeenCalled();
    expect(createLog).not.toHaveBeenCalled();
    expect(trackMetric).not.toHaveBeenCalled();
  });

  it.each([
    { enabled: true, actionsEnabled: true, expected: true },
    { enabled: false, actionsEnabled: true, expected: false },
    { enabled: true, actionsEnabled: false, expected: false },
  ])(
    'isActionEnabled: enabled=$enabled, quota=$actionsEnabled',
    async ({ enabled, actionsEnabled, expected }) => {
      setIsCloud(true);
      getAction.mockResolvedValueOnce({ enabled, script: '' });
      getSubscriptionData.mockResolvedValue({
        quota: { actionsEnabled },
      } as Awaited<ReturnType<SubscriptionLibrary['getSubscriptionData']>>);

      await expect(library.isActionEnabled(LogtoActionKey.PreRegister)).resolves.toBe(expected);
    }
  );

  it('allows PostSignIn execution errors to continue without action enrichment', async () => {
    getAction.mockResolvedValueOnce({
      enabled: true,
      onExecutionError: 'allow',
      script: `
        const runAction = () => {
          throw new Error('Broken');
        };
      `,
    });

    await expect(
      runAction({
        key: LogtoActionKey.PostSignIn,
        event: {},
      })
    ).resolves.toBeUndefined();

    expect(mockAppend).toHaveBeenLastCalledWith(
      expect.objectContaining({
        result: LogResult.Error,
        decision: 'continue',
        errorPolicyOutcome: 'allow',
      })
    );
  });

  it('keeps PostFirstFactorVerification allow-mode errors from granting access', () => {
    const decision = getActionExecutionErrorPolicyDecision({
      key: LogtoActionKey.PostFirstFactorVerification,
      onExecutionError: 'allow',
    });
    const expectedDecision: ActionExecutionErrorFallback = {
      action: 'rejectInvalidCredentials',
    };

    expect(decision).toEqual(expectedDecision);
  });

  it('returns the invalid-credentials fallback for PostFirstFactorVerification allow-mode execution errors', async () => {
    getAction.mockResolvedValueOnce({
      enabled: true,
      onExecutionError: 'allow',
      script: `
        const runAction = () => {
          throw new Error('Broken');
        };
      `,
    });

    await expect(
      runAction({
        key: LogtoActionKey.PostFirstFactorVerification,
        event: {},
      })
    ).resolves.toEqual({
      action: 'rejectInvalidCredentials',
    });

    expect(mockAppend).toHaveBeenLastCalledWith(
      expect.objectContaining({
        result: LogResult.Error,
        decision: 'rejectInvalidCredentials',
        errorPolicyOutcome: 'block',
      })
    );
  });

  it('reports execution errors to telemetry without any tenant-authored text', async () => {
    const password = 'secret-password';
    const script = 'const privateActionScript = true;';
    const environmentSecret = 'environment-secret-value';
    const trackException = jest.spyOn(appInsights, 'trackException').mockResolvedValue();
    class SensitiveExecutionError extends Error {
      override readonly name = environmentSecret;

      readonly code = password;
    }
    const executionError = new SensitiveExecutionError(
      `Action failed with ${password} ${script} ${environmentSecret}`
    );
    jest.spyOn(ActionLibrary, 'runScriptLocally').mockRejectedValueOnce(executionError);
    getAction.mockResolvedValueOnce({
      enabled: true,
      onExecutionError: 'allow',
      script,
      environmentVariables: {
        API_TOKEN: environmentSecret,
      },
    });

    await expect(
      runAction({
        key: LogtoActionKey.PostFirstFactorVerification,
        event: {
          key: LogtoActionKey.PostFirstFactorVerification,
          interactionEvent: InteractionEvent.SignIn,
          verificationType: VerificationType.Password,
          identifier: { type: SignInIdentifier.Username, value: 'old_user' },
          user: null,
          password,
        },
      })
    ).resolves.toEqual({
      action: 'rejectInvalidCredentials',
    });

    const trackedError = trackException.mock.calls[0]?.[0];
    expect(trackedError).toBeInstanceOf(Error);
    expect(trackedError).toMatchObject({
      name: 'ActionExecutionError',
      message: 'Action execution failed.',
    });
    expect((trackedError as Error).stack).not.toContain(password);
    expect(JSON.stringify(trackedError)).not.toContain(script);
    expect(JSON.stringify(trackedError)).not.toContain(environmentSecret);
    // The projected event never carries the end user's credential, and the audit error summary
    // scrubs that same credential out of the script-authored message.
    const serializedAuditPayload = JSON.stringify(mockAppend.mock.calls);
    expect(serializedAuditPayload).not.toContain(password);
    expect(mockAppend).toHaveBeenLastCalledWith(
      expect.objectContaining({
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- Jest asymmetric matcher is typed as `any`.
        actionError: expect.objectContaining({
          message: `Action failed with [redacted] ${script} ${environmentSecret}`,
        }),
      })
    );
    expect(trackException).toHaveBeenCalledWith(trackedError, {
      properties: {
        actionType: 'PostFirstFactorVerification',
        runtimeLocation: 'local',
        outcome: 'executionError',
        action: 'noop',
      },
    });
    expect(JSON.stringify(trackException.mock.calls)).not.toContain(password);
    expect(JSON.stringify(trackException.mock.calls)).not.toContain(script);
    expect(JSON.stringify(trackException.mock.calls)).not.toContain(environmentSecret);
    expectActionMetrics({
      actionType: 'PostFirstFactorVerification',
      runtimeLocation: 'local',
      outcome: 'executionError',
      action: 'noop',
    });
  });

  it('removes remote request details from tracked execution errors', async () => {
    const functionKey = 'function-key';
    class RemoteRequestError extends Error {
      readonly request = {
        options: {
          headers: { 'x-functions-key': functionKey },
        },
      };
    }

    const transportError = new RemoteRequestError('Remote runner timed out');
    const trackException = jest.spyOn(appInsights, 'trackException').mockResolvedValue();
    jest.spyOn(library, 'executeScript').mockRejectedValueOnce(transportError);
    getAction.mockResolvedValueOnce({
      enabled: true,
      onExecutionError: 'allow',
      script: '',
    });

    await expect(
      runAction({
        key: LogtoActionKey.PostSignIn,
        event: {},
      })
    ).resolves.toBeUndefined();

    const trackedError = trackException.mock.calls[0]?.[0];
    expect(trackedError).toBeInstanceOf(Error);
    expect(trackedError).not.toBe(transportError);
    expect(trackedError).toMatchObject({
      name: 'ActionExecutionError',
      message: 'Action execution failed.',
    });
    expect(Object.hasOwn(trackedError as Error, 'request')).toBe(false);
    expect(JSON.stringify(trackedError)).not.toContain(functionKey);
  });

  it('blocks PostSignIn execution errors with the owning flow failure by default', async () => {
    getAction.mockResolvedValueOnce({
      enabled: true,
      script: `
        const runAction = () => {
          throw new Error('Broken');
        };
      `,
    });

    await expect(
      runAction({
        key: LogtoActionKey.PostSignIn,
        event: {},
      })
    ).rejects.toMatchObject({
      code: 'session.verification_failed',
      status: 400,
    });

    expect(mockAppend).toHaveBeenLastCalledWith(
      expect.objectContaining({
        result: LogResult.Error,
        decision: 'throw',
        errorPolicyOutcome: 'block',
      })
    );
    expectActionMetrics({
      actionType: 'PostSignIn',
      runtimeLocation: 'local',
      outcome: 'executionError',
      action: 'noop',
    });
  });

  it('records a PreRegister deny as the decision without logging the script message', async () => {
    const message = 'script-authored-deny-message';
    getAction.mockResolvedValueOnce({
      enabled: true,
      script: `const runAction = () => ({ action: 'deny', message: '${message}' });`,
    });

    await runAction({ key: LogtoActionKey.PreRegister, event: {} });

    expect(mockAppend).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ action: 'deny', decision: 'deny' })
    );
    expectActionMetrics({
      actionType: 'PreRegister',
      runtimeLocation: 'local',
      outcome: 'success',
      action: 'deny',
    });
    expect(JSON.stringify(mockAppend.mock.calls)).not.toContain(message);
  });

  it('blocks PreRegister execution errors with the action failure by default', () => {
    const decision = getActionExecutionErrorPolicyDecision({ key: LogtoActionKey.PreRegister });

    expect(decision).toMatchObject({
      action: 'throw',
      error: { code: 'action.general', status: 422 },
    });
    expect(
      getActionExecutionErrorPolicyDecision({
        key: LogtoActionKey.PreRegister,
        onExecutionError: 'allow',
      })
    ).toEqual({ action: 'continue' });
  });

  it('returns the owning flow failure for block-mode execution errors', () => {
    const decision: ActionExecutionErrorPolicyDecision = getActionExecutionErrorPolicyDecision({
      key: LogtoActionKey.PostSignIn,
      onExecutionError: 'block',
    });

    expect(decision.action).toBe('throw');
    if (decision.action !== 'throw') {
      throw new Error('Expected throw decision');
    }
    expect(decision.error).toMatchObject({
      code: 'session.verification_failed',
      status: 400,
    });
  });
});
/* eslint-enable max-lines */
