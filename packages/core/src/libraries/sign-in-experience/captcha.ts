import {
  adminTenantId,
  type CaptchaProvider,
  CaptchaType,
  turnstileAlwaysPassConfig,
} from '@logto/schemas';
import { createRemoteJWKSet, type JWTPayload, jwtVerify } from 'jose';
import type { Context } from 'koa';

import { EnvSet } from '#src/env-set/index.js';
import type { LogEntry } from '#src/middleware/koa-audit-log.js';

export const captchaTestAuthorizationHeader = 'logto-captcha-test-authorization';

const githubActionsIssuer = 'https://token.actions.githubusercontent.com';
// Share the signing key cache across requests. jose only fetches keys on verification.
const githubKeys = createRemoteJWKSet(new URL('/.well-known/jwks', githubActionsIssuer));

export type CaptchaRequestContext = Pick<Context, 'get' | 'set'>;

const matchesWorkflow = (payload: JWTPayload, workflow: string) => {
  const { repository, ref } = payload;
  return (
    payload.event_name === 'workflow_dispatch' &&
    typeof repository === 'string' &&
    typeof ref === 'string' &&
    ref.startsWith('refs/heads/') &&
    payload.workflow_ref === `${repository}/.github/workflows/${workflow}@${ref}` &&
    (payload.job_workflow_ref === undefined || payload.job_workflow_ref === payload.workflow_ref)
  );
};

const getTrustedRunId = async (token: string) => {
  const { smokeTestTrust: trust } = EnvSet;
  if (!trust) {
    return;
  }

  try {
    const { payload } = await jwtVerify(token, githubKeys, {
      issuer: githubActionsIssuer,
      audience: new URL('/smoke-test', trust.origin).href,
      algorithms: ['RS256'],
      requiredClaims: ['exp'],
    });
    const { run_id: runId } = payload;
    if (
      payload.repository_id === trust.repositoryId &&
      matchesWorkflow(payload, trust.workflow) &&
      typeof runId === 'string' &&
      /^[1-9]\d*$/.test(runId)
    ) {
      return runId;
    }
  } catch {
    // Invalid credentials or unavailable signing keys must leave normal Turnstile validation intact.
  }
};

/** Resolve both Turnstile keys per request without modifying the stored provider. */
export const resolveCaptchaProvider = async (
  provider: CaptchaProvider,
  ctx?: CaptchaRequestContext,
  log?: LogEntry
): Promise<CaptchaProvider> => {
  if (
    provider.tenantId !== adminTenantId ||
    provider.config.type !== CaptchaType.Turnstile ||
    !ctx
  ) {
    return provider;
  }

  const token = ctx.get(captchaTestAuthorizationHeader);
  if (!token) {
    return provider;
  }

  const githubRunId = await getTrustedRunId(token);
  if (!githubRunId) {
    return provider;
  }

  log?.append({ captchaTrust: 'github-smoke-test', githubRunId });
  ctx.set('Cache-Control', 'private, no-store');
  return { ...provider, config: turnstileAlwaysPassConfig };
};
