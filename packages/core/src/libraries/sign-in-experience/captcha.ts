import {
  adminTenantId,
  type CaptchaProvider,
  CaptchaType,
  turnstileAlwaysPassConfig,
} from '@logto/schemas';
import { createRemoteJWKSet, errors as joseErrors, type JWTPayload, jwtVerify } from 'jose';
import type { Context } from 'koa';

import { EnvSet } from '#src/env-set/index.js';
import type { LogEntry } from '#src/middleware/koa-audit-log.js';

export const captchaTestAuthorizationHeader = 'logto-captcha-test-authorization';

const githubActionsIssuer = 'https://token.actions.githubusercontent.com';
// Share the signing key cache across requests. jose only fetches keys on verification.
const githubKeys = createRemoteJWKSet(new URL('/.well-known/jwks', githubActionsIssuer));

export type CaptchaRequestContext = Pick<Context, 'get' | 'set'>;

const matchesWorkflow = (
  payload: JWTPayload,
  { workflow, allowedCallers = [] }: NonNullable<typeof EnvSet.smokeTestTrust>
) => {
  const { repository, ref, workflow_ref: caller, job_workflow_ref: job } = payload;
  if (
    payload.event_name !== 'workflow_dispatch' ||
    typeof repository !== 'string' ||
    typeof ref !== 'string' ||
    !ref.startsWith('refs/heads/')
  ) {
    return false;
  }

  const workflowReference = (filename: string) =>
    `${repository}/.github/workflows/${filename}@${ref}`;
  const expected = workflowReference(workflow);
  // Only a direct run may omit job_workflow_ref. An allowed caller must run the trusted workflow.
  if (caller === expected) {
    return job === undefined || job === expected;
  }

  return (
    job === expected && allowedCallers.some((filename) => caller === workflowReference(filename))
  );
};

const getTrustedRunId = async (token: string, log?: LogEntry) => {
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
      matchesWorkflow(payload, trust) &&
      typeof runId === 'string' &&
      /^[1-9]\d*$/.test(runId)
    ) {
      return runId;
    }
  } catch (error: unknown) {
    // Some jose errors contain the token payload. Only record the library's error code.
    log?.append({
      captchaTrustError: error instanceof joseErrors.JOSEError ? error.code : 'verification_failed',
    });
    return;
  }

  log?.append({ captchaTrustError: 'claims_mismatch' });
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

  const githubRunId = await getTrustedRunId(token, log);
  if (!githubRunId) {
    return provider;
  }

  log?.append({ captchaTrust: 'github-smoke-test', githubRunId });
  ctx.set('Cache-Control', 'private, no-store');
  return { ...provider, config: turnstileAlwaysPassConfig };
};
