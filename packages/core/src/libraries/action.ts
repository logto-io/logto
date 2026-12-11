/* eslint-disable max-lines -- Action runtime, policy, audit, and telemetry share one orchestration flow. */
import { appInsights } from '@logto/app-insights/node';
import {
  adminTenantId,
  action as actionLog,
  LogResult,
  LogtoActionKey,
  loggableActionValidationGuard,
  type ActionExecutionErrorPolicy,
  type ActionExecutionRequestBody,
  type ActionResultRejection,
  type LoggableActionValidation,
} from '@logto/schemas';
import { got, HTTPError } from 'got';

import { EnvSet } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import type { LogtoConfigLibrary } from '#src/libraries/logto-config.js';
import type { SubscriptionLibrary } from '#src/libraries/subscription.js';
import type { LogContext, LogPayload } from '#src/middleware/koa-audit-log.js';
import { parseAzureFunctionsResponseError } from '#src/utils/custom-jwt/index.js';

import {
  buildActionTelemetryError,
  buildSafeActionErrorSummary,
  getActionEventCredentials,
  toLoggableActionEvent,
  toLoggableActionResult,
} from './action-sanitization.js';
import {
  getActionExecutionErrorTelemetryProperties,
  getActionResultTelemetryProperties,
  type ActionRuntimeLocation,
  trackActionExecutionMetrics,
} from './action-telemetry.js';
import { type CloudConnectionLibrary } from './cloud-connection.js';
import {
  buildCloudScriptFailureError,
  buildScriptFailureError,
  runScriptOnCloud,
  runScriptOnWorkerPool,
} from './script-runner/index.js';

const actionFunctionName = 'runAction';
const defaultActionExecutionErrorPolicy = 'block' satisfies ActionExecutionErrorPolicy;
/**
 * Azure Function vm2 timeout is 3000ms. Use a slightly higher HTTP deadline so the
 * client can surface Function-side failures instead of racing the sandbox limit.
 *
 * Only used by the Azure Functions runtime; the Cloud script runner owns its own budget.
 */
const remoteActionRequestTimeout = 5000;

export type ActionExecutionErrorFallback = {
  action: 'rejectInvalidCredentials';
};

export type ActionExecutionErrorPolicyDecision =
  | {
      action: 'throw';
      error: RequestError;
    }
  | {
      action: 'continue';
    }
  | ActionExecutionErrorFallback;

type ActionScriptPayload<Event> = {
  event: Event;
  environmentVariables?: Record<string, string>;
};

type ActionRunnerData<Event> = {
  script: string;
  event: Event;
  environmentVariables?: Record<string, string>;
};

type ActionEventSource<Event> =
  | {
      event: Event;
    }
  | {
      getEvent: () => Promise<Event>;
    };

/**
 * How the caller handles an Action result: the value to continue with, or the error to fail with.
 * `rejection` explains, for the audit log, why Logto did not accept what the script returned.
 */
export type ActionResultValidation<Result> =
  | { result: Result; rejection?: ActionResultRejection }
  | { error: RequestError; rejection: ActionResultRejection };

export const resolveActionResultValidation = <Result>(
  validation: ActionResultValidation<Result>
): Result => {
  if ('error' in validation) {
    throw validation.error;
  }

  return validation.result;
};

type RunActionData<Event, Result> = ActionEventSource<Event> & {
  key: LogtoActionKey;
  auditContext: Pick<LogContext, 'createLog'> &
    Pick<LogPayload, 'applicationId' | 'cimdClientId' | 'sessionId' | 'userId'>;
  /**
   * Validate what the script returned. Also called with the error-policy fallback when the script
   * fails, and with `undefined` when no Action runs, so every path yields a validated result.
   */
  validateResult: (result?: unknown) => ActionResultValidation<Result>;
};

type ActionExecutionErrorHandlingData = {
  key: LogtoActionKey;
  onExecutionError?: ActionExecutionErrorPolicy;
};

type ActionExecutionOutcome =
  | { status: 'success'; result: unknown }
  | { status: 'error'; error: unknown };

const actionLogTypes = Object.freeze({
  [LogtoActionKey.PostFirstFactorVerification]: actionLog.Type.PostFirstFactorVerification,
  [LogtoActionKey.PostSignIn]: actionLog.Type.PostSignIn,
  [LogtoActionKey.PreRegister]: actionLog.Type.PreRegister,
} satisfies Record<LogtoActionKey, actionLog.Type>);

const getActionLogKey = (key: LogtoActionKey): actionLog.LogKey =>
  `${actionLog.prefix}.${actionLogTypes[key]}`;

/**
 * What a result action does. An action with payload `fields` only takes effect when one of them
 * is set; an action without them, such as `deny`, is the decision by itself.
 */
type ActionResultEffect = {
  fields: readonly string[];
  missingDecision: 'invalid' | 'noop';
};

const actionResultEffects: Readonly<
  Record<LogtoActionKey, Readonly<Record<string, ActionResultEffect>>>
> = Object.freeze({
  [LogtoActionKey.PostFirstFactorVerification]: {
    createUser: { fields: ['user'], missingDecision: 'invalid' },
    updateUser: { fields: ['user'], missingDecision: 'invalid' },
  },
  [LogtoActionKey.PostSignIn]: {
    updateUser: { fields: ['user'], missingDecision: 'noop' },
  },
  [LogtoActionKey.PreRegister]: {
    allow: { fields: [], missingDecision: 'noop' },
    deny: { fields: [], missingDecision: 'noop' },
  },
});

const hasActionResultEffect = (result: unknown, effectFields: readonly string[]) =>
  typeof result === 'object' &&
  result !== null &&
  effectFields.some((field) => {
    const descriptor = Object.getOwnPropertyDescriptor(result, field);

    return descriptor !== undefined && 'value' in descriptor && descriptor.value !== undefined;
  });

const getActionResultActionSummary = (key: LogtoActionKey, result: unknown) => {
  try {
    if (typeof result !== 'object' || result === null) {
      return { decision: 'noop' };
    }

    const rawAction: unknown = Reflect.get(result, 'action');

    if (typeof rawAction !== 'string') {
      return { decision: 'noop' };
    }

    const effect = actionResultEffects[key][rawAction];

    if (!effect) {
      return { decision: 'invalid' };
    }

    if (effect.fields.length > 0 && !hasActionResultEffect(result, effect.fields)) {
      return { decision: effect.missingDecision };
    }

    return { action: rawAction, decision: rawAction };
  } catch {
    return { decision: 'invalid' };
  }
};

const toLoggableActionValidation = ({
  rejection,
}: ActionResultValidation<unknown>): { validation: LoggableActionValidation } & Pick<
  LogPayload,
  'result'
> => {
  if (!rejection) {
    return { validation: { outcome: 'accepted' } };
  }

  // Parsing strips anything outside the loggable shape, in case a rejection carries more than
  // its type declares.
  const parsed = loggableActionValidationGuard.safeParse({ outcome: 'rejected', ...rejection });

  return {
    result: LogResult.Error,
    validation: parsed.success ? parsed.data : { outcome: 'rejected', reason: rejection.reason },
  };
};

const getActionErrorFallback = (key: LogtoActionKey): ActionExecutionErrorPolicyDecision => {
  switch (key) {
    case LogtoActionKey.PostFirstFactorVerification: {
      return { action: 'rejectInvalidCredentials' };
    }
    case LogtoActionKey.PostSignIn: {
      return {
        action: 'throw',
        error: new RequestError({ code: 'session.verification_failed', status: 400 }),
      };
    }
    case LogtoActionKey.PreRegister: {
      return {
        action: 'throw',
        error: new RequestError({ code: 'action.general', status: 422 }),
      };
    }
  }

  throw new TypeError('Unsupported action key');
};

export const getActionExecutionErrorPolicyDecision = ({
  key,
  onExecutionError = defaultActionExecutionErrorPolicy,
}: ActionExecutionErrorHandlingData): ActionExecutionErrorPolicyDecision => {
  if (onExecutionError === 'allow') {
    return key === LogtoActionKey.PostFirstFactorVerification
      ? { action: 'rejectInvalidCredentials' }
      : { action: 'continue' };
  }

  return getActionErrorFallback(key);
};

/**
 * The telemetry label for where a run executes.
 *
 * Deliberately kept in sync with the branch {@link ActionLibrary.runScriptRemotely} takes, so the
 * split between regions served by the Cloud script runner (`cloud`) and those on the Azure
 * Functions fallback (`azure`) is readable in the metric — which is what makes a per-region
 * rollback observable.
 */
const getTelemetryRuntimeLocation = (): ActionRuntimeLocation => {
  const { isCloud, scriptRunnerEndpoint } = EnvSet.values;

  if (!isCloud) {
    return 'local';
  }

  return scriptRunnerEndpoint ? 'cloud' : 'azure';
};

const applyActionExecutionErrorPolicyDecision = (decision: ActionExecutionErrorPolicyDecision) => {
  if (decision.action === 'throw') {
    throw decision.error;
  }

  return decision.action === 'rejectInvalidCredentials' ? decision : undefined;
};

export class ActionLibrary {
  static async runScriptLocally<Event>(
    data: ActionRunnerData<Event>,
    tenantId: string
  ): Promise<unknown> {
    const { script, event, environmentVariables } = data;
    // No `api` capability for Actions: the payload stays `{ event, environmentVariables }`, and
    // the worker only injects `api` for the Custom JWT entry.
    const payload: ActionScriptPayload<Event> = {
      event,
      environmentVariables,
    };

    const result = await runScriptOnWorkerPool({
      script,
      entry: actionFunctionName,
      payload,
      tenantId,
    });

    if (!result.ok) {
      throw buildScriptFailureError(result);
    }

    return result.value;
  }

  constructor(
    private readonly tenantId: string,
    private readonly logtoConfigs: LogtoConfigLibrary,
    private readonly subscription: SubscriptionLibrary,
    private readonly cloudConnection: CloudConnectionLibrary
  ) {}

  get isRegionalAzureFunctionAppConfigured(): boolean {
    const { azureFunctionUntrustedAppKey, azureFunctionUntrustedAppEndpoint } = EnvSet.values;

    return Boolean(azureFunctionUntrustedAppKey && azureFunctionUntrustedAppEndpoint);
  }

  /**
   * Shared entry point for production `runAction()` and Management API dry runs.
   * Cloud always executes remotely; OSS / self-hosted runs locally on the worker pool.
   * Cloud remote failures must never fall back to the local runner.
   */
  async executeScript({
    script,
    actionType,
    event,
    environmentVariables,
    isTest,
  }: {
    script: string;
    actionType: LogtoActionKey;
    // Production events are typed domain objects; dry-run uses JSON via the guard.
    event: unknown;
    environmentVariables?: Record<string, string>;
    /**
     * Whether this is a dry run. Set by the Management API test route, never by `runAction()`, so
     * the Cloud runner can tell a Console "test" apart from production traffic. The local runners
     * ignore it.
     */
    isTest?: boolean;
  }): Promise<unknown> {
    const payload = { script, actionType, event, environmentVariables };

    if (EnvSet.values.isCloud) {
      return this.runScriptRemotely(payload, isTest);
    }

    return ActionLibrary.runScriptLocally(payload, this.tenantId);
  }

  /**
   * For Logto Cloud use only. Run the action script remotely in an isolated environment.
   * For OSS version, use @see ActionLibrary.runScriptLocally instead.
   */
  async runScriptRemotely(
    data: {
      script: string;
      actionType: LogtoActionKey;
      event: unknown;
      environmentVariables?: Record<string, string>;
    },
    /** Whether this is a dry run. The Azure Functions runtime has no notion of it. */
    isTest?: boolean
  ): Promise<unknown> {
    /**
     * The Azure Functions runtime is kept as a per-region fallback rather than retired: on a
     * region whose untrusted function app is configured, a script runner outage is routed around
     * by unsetting `SCRIPT_RUNNER_ENDPOINT` there, with no code change and no coordinated
     * rollback. Where that app is not configured this runtime throws the 422 below, exactly as it
     * does today.
     */
    const { scriptRunnerEndpoint } = EnvSet.values;

    if (!scriptRunnerEndpoint) {
      return this.runScriptOnAzureFunction(data);
    }

    const { script, event, environmentVariables } = data;

    /**
     * `actionType` selects the script on this side and is deliberately not forwarded — anything
     * in `payload` becomes a visible field of the script's `runAction` argument, and the
     * authoring contract promises `{ event, environmentVariables }` only.
     */
    const payload: ActionScriptPayload<unknown> = { event, environmentVariables };

    const result = await runScriptOnCloud({
      cloudConnection: this.cloudConnection,
      endpoint: scriptRunnerEndpoint,
      tenantId: this.tenantId,
      script,
      entry: actionFunctionName,
      payload,
      isTest,
    });

    if (!result.ok) {
      throw buildCloudScriptFailureError(result);
    }

    return result.value;
  }

  /** Whether {@link ActionLibrary.runAction} would run the action's script. */
  async isActionEnabled(key: LogtoActionKey): Promise<boolean> {
    if (!(await this.findEnabledAction(key))) {
      return false;
    }

    return this.isActionsEnabledByQuota();
  }

  async runAction<Event, Result>({
    key,
    auditContext: { createLog, ...auditContext },
    validateResult,
    ...eventSource
  }: RunActionData<Event, Result>): Promise<Result> {
    const action = await this.findEnabledAction(key);

    if (!action || !(await this.isActionsEnabledByQuota())) {
      return resolveActionResultValidation(validateResult());
    }

    const event = 'getEvent' in eventSource ? await eventSource.getEvent() : eventSource.event;
    const executionPayload: ActionExecutionRequestBody = {
      script: action.script,
      actionType: key,
      // Production events are always JSON-serializable payloads from Core call sites.
      // eslint-disable-next-line no-restricted-syntax -- Generic Event is wider than Json; cast at the shared execution boundary.
      event: event as ActionExecutionRequestBody['event'],
      environmentVariables: action.environmentVariables,
    };
    const onExecutionError = action.onExecutionError ?? defaultActionExecutionErrorPolicy;
    const runtimeLocation = EnvSet.values.isCloud ? 'remote' : 'local';
    const telemetryRuntimeLocation = getTelemetryRuntimeLocation();
    const log = createLog(getActionLogKey(key), { independent: true });

    log.append({
      ...auditContext,
      tenantId: this.tenantId,
      actionType: key,
      runtimeLocation,
      onExecutionError,
      event: toLoggableActionEvent(key, event),
    });

    const startedAt = Date.now();
    const executionOutcome = await this.executeScript(executionPayload).then<
      ActionExecutionOutcome & { durationMs: number },
      ActionExecutionOutcome & { durationMs: number }
    >(
      (result) => ({ status: 'success', result, durationMs: Date.now() - startedAt }),
      (error: unknown) => ({ status: 'error', error, durationMs: Date.now() - startedAt })
    );
    const { durationMs } = executionOutcome;
    const telemetryProperties =
      executionOutcome.status === 'error'
        ? getActionExecutionErrorTelemetryProperties(key, telemetryRuntimeLocation)
        : getActionResultTelemetryProperties({
            key,
            event,
            result: executionOutcome.result,
            runtimeLocation: telemetryRuntimeLocation,
          });

    try {
      if (executionOutcome.status === 'error') {
        const { error } = executionOutcome;
        const decision = getActionExecutionErrorPolicyDecision({ key, onExecutionError });

        log.append({
          result: LogResult.Error,
          durationMs,
          decision: decision.action,
          errorPolicyOutcome: decision.action === 'continue' ? 'allow' : 'block',
          actionError: buildSafeActionErrorSummary(error, {
            redactValues: getActionEventCredentials(event),
          }),
        });

        void appInsights.trackException(buildActionTelemetryError(error), {
          properties: telemetryProperties,
        });

        // The fallback is Logto's own value, not a script result, so any rejection it gets
        // (such as `invalid_result` for `rejectInvalidCredentials`) is meaningless and not logged.
        return resolveActionResultValidation(
          validateResult(applyActionExecutionErrorPolicyDecision(decision))
        );
      }

      const { result } = executionOutcome;
      const actionSummary = getActionResultActionSummary(key, result);

      log.append({
        durationMs,
        ...actionSummary,
        actionResult: toLoggableActionResult(result),
      });

      const validation = validateResult(result);
      log.append(toLoggableActionValidation(validation));

      return resolveActionResultValidation(validation);
    } finally {
      trackActionExecutionMetrics({ durationMs, properties: telemetryProperties });
    }
  }

  /**
   * The Azure Functions runtime, kept as the per-region fallback for the Cloud script runner.
   *
   * Selected whenever `SCRIPT_RUNNER_ENDPOINT` is unset. `isTest` is deliberately not forwarded:
   * this runtime has no notion of a dry run, and nothing is lost by it — vm2 builds a fresh VM per
   * call, so a test run can never share state with production the way a warm isolate could.
   */
  private async runScriptOnAzureFunction({
    script,
    actionType,
    event,
    environmentVariables,
  }: {
    script: string;
    actionType: LogtoActionKey;
    event: unknown;
    environmentVariables?: Record<string, string>;
  }): Promise<unknown> {
    const { azureFunctionUntrustedAppKey, azureFunctionUntrustedAppEndpoint } = EnvSet.values;

    if (!this.isRegionalAzureFunctionAppConfigured) {
      throw new RequestError(
        { code: 'action.general', status: 422 },
        { message: 'Remote action runner is not configured.' }
      );
    }

    try {
      return await got
        // The remote runner must invoke `runAction` from the supplied script.
        .post(new URL('/api/actions', azureFunctionUntrustedAppEndpoint), {
          json: {
            script,
            actionType,
            event,
            environmentVariables,
          },
          headers: {
            'x-functions-key': azureFunctionUntrustedAppKey,
          },
          // Got@14 expects a Delays object; bound the whole request slightly above the AF VM timeout.
          timeout: { request: remoteActionRequestTimeout },
        })
        .json<unknown>();
    } catch (error: unknown) {
      if (error instanceof HTTPError) {
        throw parseAzureFunctionsResponseError(error);
      }

      throw error;
    }
  }

  private async findEnabledAction(key: LogtoActionKey) {
    try {
      const action = await this.logtoConfigs.getAction(key);

      if (!action?.enabled) {
        return;
      }

      return action;
    } catch (error: unknown) {
      if (
        error instanceof RequestError &&
        error.code === 'entity.not_exists_with_id' &&
        error.status === 404
      ) {
        return;
      }

      throw error;
    }
  }

  private async isActionsEnabledByQuota(): Promise<boolean> {
    const { isCloud } = EnvSet.values;

    if (!isCloud || this.tenantId === adminTenantId) {
      return true;
    }

    const { quota } = await this.subscription.getSubscriptionData();

    return quota.actionsEnabled;
  }
}
/* eslint-enable max-lines */
