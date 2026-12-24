import {
  adminTenantId,
  CaptchaType,
  InteractionEvent,
  ssrPlaceholder,
  turnstileAlwaysPassConfig,
} from '@logto/schemas';
import { GlobalValues } from '@logto/shared';
import { noop } from '@silverhand/essentials';
import { exportJWK, generateKeyPair, SignJWT, type JWTPayload } from 'jose';

import { mockCaptchaProvider } from '#src/__mocks__/captcha.js';
import { mockSignInExperience } from '#src/__mocks__/sign-in-experience.js';
import { EnvSet } from '#src/env-set/index.js';
import { loadSmokeTestTrust } from '#src/env-set/utils.js';
import { resolveCaptchaProvider } from '#src/libraries/sign-in-experience/captcha.js';
import koaAuditLog, { type LogContext, LogEntry } from '#src/middleware/koa-audit-log.js';
import koaErrorHandler from '#src/middleware/koa-error-handler.js';
import koaExperienceSsr from '#src/middleware/koa-experience-ssr.js';
import koaI18next, { type WithI18nContext } from '#src/middleware/koa-i18next.js';
import {
  buildExperienceApiBaseDocument,
  buildManagementApiBaseDocument,
} from '#src/routes/swagger/utils/documents.js';
import wellKnownRoutes from '#src/routes/well-known/index.js';
import type Queries from '#src/tenants/Queries.js';
import { MockTenant } from '#src/test-utils/tenant.js';
import { createContextWithRouteParameters, createRequester } from '#src/utils/test-utils.js';

import experienceRoutes from './index.js';

const { jest } = import.meta;
const githubActionsIssuer = 'https://token.actions.githubusercontent.com';
const adminEndpoint = 'https://example.com';
const header = 'logto-captcha-test-authorization';
const repository = 'example/app';
const reference = 'refs/heads/release/test';
const workflow = 'smoke.yml';
const workflowReference = (file: string, gitReference = reference) =>
  `${repository}/.github/workflows/${file}@${gitReference}`;
const caller = 'checks.yaml';
const calledWorkflow = {
  workflow_ref: workflowReference(caller),
  job_workflow_ref: workflowReference(workflow),
};
const repositoryId = '12345';
const runId = '9876543210';
const trust = JSON.stringify({ repositoryId, workflow });
const provider = { ...mockCaptchaProvider, tenantId: adminTenantId };
const { publicKey, privateKey } = await generateKeyPair('RS256');
const publicJwk = await exportJWK(publicKey);
const sign = async (overrides: JWTPayload = {}) =>
  new SignJWT({
    iss: githubActionsIssuer,
    aud: `${adminEndpoint}/smoke-test`,
    exp: Math.floor(Date.now() / 1000) + 300,
    repository,
    repository_id: repositoryId,
    run_id: runId,
    event_name: 'workflow_dispatch',
    ref: reference,
    workflow_ref: workflowReference(workflow),
    ...overrides,
  })
    .setProtectedHeader({ alg: 'RS256' })
    .sign(privateKey);

const token = await sign();
const siteverify = jest.fn(
  ({ secret }: Record<string, string>) => secret === turnstileAlwaysPassConfig.secretKey
);
const insertLog = jest.fn<Promise<void>, Parameters<Queries['logs']['insertLog']>>();
const getCaptchaLog = () =>
  insertLog.mock.calls.find(([entry]) => entry.key === 'Interaction.Create.Captcha')?.[0].payload;
const tenant = new MockTenant(
  undefined,
  {
    captchaProviders: { findCaptchaProvider: async () => provider },
    signInExperiences: {
      findDefaultSignInExperience: async () => ({
        ...mockSignInExperience,
        singleSignOnEnabled: false,
        captchaPolicy: { enabled: true },
      }),
    },
    tenants: { findTenantMetadataById: jest.fn().mockResolvedValue({}) },
    logs: { insertLog },
  },
  { getLogtoConnectors: async () => [] },
  { phrases: { getPhrases: jest.fn().mockResolvedValue({}) } }
);

const settings = createRequester({ tenantContext: tenant, anonymousRoutes: wellKnownRoutes });
const requester = createRequester<unknown, WithI18nContext & LogContext, unknown>({
  tenantContext: tenant,
  anonymousRoutes: experienceRoutes,
  middlewares: [koaI18next(), koaErrorHandler(), koaAuditLog(tenant.queries)],
});

const originalEnv = process.env;
const originalValues = EnvSet.values;
const originalTrust = EnvSet.smokeTestTrust;
const configure = (options: NodeJS.ProcessEnv = {}) => {
  process.env = {
    ...originalEnv,
    IS_CLOUD: '1',
    ADMIN_ENDPOINT: adminEndpoint,
    SMOKE_TEST_GITHUB_TRUST: trust,
    ...options,
  };
  Reflect.set(EnvSet, 'values', new GlobalValues());
  Reflect.set(EnvSet.values, 'isDevFeaturesEnabled', false);
  Reflect.set(EnvSet, 'smokeTestTrust', loadSmokeTestTrust(EnvSet.values));
};

beforeAll(() => {
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    if (String(input) === `${githubActionsIssuer}/.well-known/jwks`) {
      return Response.json({ keys: [publicJwk] });
    }

    if (
      input instanceof Request &&
      input.url === 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
    ) {
      const form = new URLSearchParams(await input.text());
      return Response.json({ success: siteverify(Object.fromEntries(form)) });
    }

    throw new Error('Unexpected fetch');
  });
});

beforeEach(() => {
  configure();
  jest.clearAllMocks();
});

afterAll(() => {
  process.env = originalEnv;
  Reflect.set(EnvSet, 'values', originalValues);
  Reflect.set(EnvSet, 'smokeTestTrust', originalTrust);
  jest.restoreAllMocks();
});

describe('Turnstile smoke tests', () => {
  it.each(['sign-in-exp', 'experience'])(
    'only sends the public test key on the trusted %s request',
    async (path) => {
      const url = `/.well-known/${path}`;
      const response = await settings.get(url).set(header, token).expect(200);
      expect(response.headers['cache-control']).toContain('no-store');
      expect(response.body.captchaConfig).toEqual({
        type: CaptchaType.Turnstile,
        siteKey: turnstileAlwaysPassConfig.siteKey,
      });
      const normal = await settings.get(url).expect(200);
      expect(normal.body.captchaConfig).toEqual({
        type: CaptchaType.Turnstile,
        siteKey: provider.config.siteKey,
      });
    }
  );

  it('renders the same public test key in the initial experience HTML', async () => {
    const ctx = {
      ...createContextWithRouteParameters(),
      path: '/',
      query: {},
      body: `<script>const logtoSsr=${ssrPlaceholder};</script>`,
      get: jest.fn().mockReturnValue(token),
      set: jest.fn(),
    };
    await koaExperienceSsr(tenant.libraries, tenant.queries)(ctx, jest.fn());
    expect(ctx.body).toContain(turnstileAlwaysPassConfig.siteKey);
    expect(ctx.body).not.toContain(turnstileAlwaysPassConfig.secretKey);
    expect(ctx.body).not.toContain(token);
  });

  describe('reusable workflows', () => {
    beforeEach(() => {
      configure({
        SMOKE_TEST_GITHUB_TRUST: JSON.stringify({
          repositoryId,
          workflow,
          allowedCallers: ['ci.yml', caller],
        }),
      });
    });

    it.each([
      {},
      { job_workflow_ref: workflowReference(workflow) },
      calledWorkflow,
      { ...calledWorkflow, workflow_ref: workflowReference('ci.yml') },
    ])('accepts the trusted workflow run directly or by an allowed caller %j', async (claims) => {
      const ctx = { get: jest.fn().mockReturnValue(await sign(claims)), set: jest.fn() };
      await expect(resolveCaptchaProvider(provider, ctx)).resolves.toMatchObject({
        config: turnstileAlwaysPassConfig,
      });
    });

    it.each([
      { workflow_ref: workflowReference('other.yml') },
      { workflow_ref: workflowReference(caller, 'refs/heads/other') },
      { workflow_ref: `fork/app/.github/workflows/${caller}@${reference}` },
      { job_workflow_ref: undefined },
      { job_workflow_ref: workflowReference(caller) },
      { workflow_ref: workflowReference(workflow), job_workflow_ref: workflowReference(caller) },
      { job_workflow_ref: workflowReference('ci.yml') },
      { job_workflow_ref: workflowReference(workflow, 'refs/heads/other') },
      { job_workflow_ref: `fork/app/.github/workflows/${workflow}@${reference}` },
      { event_name: 'push' },
      { repository_id: '456' },
      {
        ref: 'refs/tags/v1',
        workflow_ref: workflowReference(caller, 'refs/tags/v1'),
        job_workflow_ref: workflowReference(workflow, 'refs/tags/v1'),
      },
    ])('requires both workflow refs on the same repository and branch %j', async (claims) => {
      const authorization = await sign({ ...calledWorkflow, ...claims });
      const ctx = { get: jest.fn().mockReturnValue(authorization), set: jest.fn() };
      await expect(resolveCaptchaProvider(provider, ctx)).resolves.toBe(provider);
    });
  });

  it('still calls Siteverify and independently checks trust on each registration', async () => {
    const body = { interactionEvent: InteractionEvent.Register, captchaToken: 'widget-token' };
    await requester.put('/experience').set(header, token).send(body).expect(204);
    expect(getCaptchaLog()).toMatchObject({
      captchaTrust: 'github-smoke-test',
      githubRunId: runId,
      success: true,
    });
    expect(JSON.stringify(insertLog.mock.calls)).not.toContain(token);
    expect(siteverify).toHaveBeenLastCalledWith({
      secret: turnstileAlwaysPassConfig.secretKey,
      response: body.captchaToken,
    });
    insertLog.mockClear();
    const untrusted = await sign({ repository_id: '456' });
    await requester.put('/experience').set(header, untrusted).send(body).expect(422);
    expect(getCaptchaLog()).toMatchObject({ captchaTrustError: 'claims_mismatch', success: false });
    expect(getCaptchaLog()).not.toHaveProperty('captchaTrust');
    expect(getCaptchaLog()).not.toHaveProperty('githubRunId');
    expect(JSON.stringify(insertLog.mock.calls)).not.toContain(untrusted);
    expect(siteverify).toHaveBeenLastCalledWith({
      secret: provider.config.secretKey,
      response: body.captchaToken,
    });
  });

  it('logs only the error code for an expired authorization', async () => {
    const expired = await sign({ exp: 1 });
    const body = { interactionEvent: InteractionEvent.Register, captchaToken: 'widget-token' };
    const response = await requester.put('/experience').set(header, expired).send(body).expect(422);
    expect(response.body).toMatchObject({ code: 'session.captcha_failed' });
    expect(getCaptchaLog()).toMatchObject({ captchaTrustError: 'ERR_JWT_EXPIRED' });
    expect(JSON.stringify(insertLog.mock.calls)).not.toContain(expired);
    expect(JSON.stringify(insertLog.mock.calls)).not.toContain(repository);
  });

  it('keeps network errors out of the log when fetching signing keys fails', async () => {
    const ctx = { get: jest.fn().mockReturnValue(token), set: jest.fn() };
    const log = new LogEntry('Interaction.Create.Captcha');
    // Advance beyond the shared JWKS cache lifetime so this request must fetch the keys.
    const clock = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 60 * 60 * 1000);
    try {
      jest.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('private network details'));
      await expect(resolveCaptchaProvider(provider, ctx, log)).resolves.toBe(provider);
      expect(log.payload).toMatchObject({ captchaTrustError: 'verification_failed' });
      expect(JSON.stringify(log.payload)).not.toContain('private network details');
    } finally {
      clock.mockRestore();
    }
  });

  it('rejects a trusted registration when Siteverify fails', async () => {
    siteverify.mockReturnValueOnce(false);
    const body = { interactionEvent: InteractionEvent.Register, captchaToken: 'widget-token' };
    const response = await requester.put('/experience').set(header, token).send(body).expect(422);
    expect(response.body).toMatchObject({ code: 'session.captcha_failed' });
    expect(siteverify).toHaveBeenCalledWith({
      secret: turnstileAlwaysPassConfig.secretKey,
      response: body.captchaToken,
    });
    expect(getCaptchaLog()).toMatchObject({
      captchaTrust: 'github-smoke-test',
      githubRunId: runId,
      success: false,
    });
    expect(getCaptchaLog()).not.toHaveProperty('captchaTrustError');
  });

  it.each([
    { iss: 'https://other.example.com' },
    { aud: 'https://other.example.com/smoke-test' },
    { exp: 1 },
    { exp: undefined },
    { nbf: Math.floor(Date.now() / 1000) + 3600 },
    { repository_id: '456' },
    { run_id: undefined },
    { run_id: 'invalid' },
    { event_name: 'pull_request' },
    calledWorkflow,
    { job_workflow_ref: workflowReference('other.yml') },
    { workflow_ref: workflowReference('other.yml') },
    { workflow_ref: `fork/app/.github/workflows/${workflow}@${reference}` },
    { workflow_ref: workflowReference(workflow, 'refs/heads/other') },
    {
      ref: 'refs/tags/v1',
      workflow_ref: workflowReference(workflow, 'refs/tags/v1'),
    },
  ])('keeps the original provider for invalid signed claims %j', async (claims) => {
    const ctx = { get: jest.fn().mockReturnValue(await sign(claims)), set: jest.fn() };
    await expect(resolveCaptchaProvider(provider, ctx)).resolves.toBe(provider);
  });

  it('rejects a token with a different signature', async () => {
    const other = await sign({ repository_id: '456' });
    const forged = `${token.slice(0, token.lastIndexOf('.'))}${other.slice(other.lastIndexOf('.'))}`;
    const ctx = { get: jest.fn().mockReturnValue(forged), set: jest.fn() };
    await expect(resolveCaptchaProvider(provider, ctx)).resolves.toBe(provider);
  });

  it.each([{ IS_CLOUD: '0' }, { SMOKE_TEST_GITHUB_TRUST: undefined }])(
    'silently ignores the header when trust is disabled %j',
    async (options) => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(noop);
      configure(options);
      const ctx = { get: jest.fn().mockReturnValue(token), set: jest.fn() };
      const log = new LogEntry('Interaction.Create.Captcha');
      await expect(resolveCaptchaProvider(provider, ctx, log)).resolves.toBe(provider);
      expect(log.payload).not.toHaveProperty('captchaTrustError');
      expect(warn).not.toHaveBeenCalled();
      expect(fetch).not.toHaveBeenCalled();
      warn.mockRestore();
    }
  );

  it.each([
    { ADMIN_ENDPOINT: undefined },
    {
      ADMIN_ENDPOINT: undefined,
      ADMIN_DISABLE_LOCALHOST: '0',
      HTTPS_CERT_PATH: 'cert.pem',
      HTTPS_KEY_PATH: 'key.pem',
    },
    { ADMIN_ENDPOINT: 'http://example.com' },
    { SMOKE_TEST_GITHUB_TRUST: '{' },
    { SMOKE_TEST_GITHUB_TRUST: JSON.stringify({ repositoryId: 12_345, workflow }) },
    { SMOKE_TEST_GITHUB_TRUST: JSON.stringify({ repositoryId }) },
    { SMOKE_TEST_GITHUB_TRUST: JSON.stringify({ repositoryId, workflow: '*' }) },
    { SMOKE_TEST_GITHUB_TRUST: JSON.stringify({ repositoryId, workflow, allowedCallers: caller }) },
    {
      SMOKE_TEST_GITHUB_TRUST: JSON.stringify({
        repositoryId,
        workflow,
        allowedCallers: [caller, '*.yml'],
      }),
    },
    {
      SMOKE_TEST_GITHUB_TRUST: JSON.stringify({
        repositoryId,
        workflow,
        allowedCallers: ['path/checks.yml'],
      }),
    },
  ])('warns only at startup for invalid configuration %j', async (options) => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(noop);
    configure(options);
    expect(EnvSet.smokeTestTrust).toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warn.mock.calls)).toContain('SMOKE_TEST_GITHUB_TRUST');
    expect(JSON.stringify(warn.mock.calls)).not.toContain(repositoryId);
    const ctx = { get: jest.fn().mockReturnValue(token), set: jest.fn() };
    await expect(resolveCaptchaProvider(provider, ctx)).resolves.toBe(provider);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(fetch).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('documents the header only for the configured admin origin', () => {
    const paths = new Map([
      ['/api/.well-known/experience', { get: { responses: {} } }],
      ['/api/.well-known/sign-in-exp', { get: { responses: {} } }],
      ['/api/experience', { put: { responses: {} } }],
    ]);
    const parameter = { name: header, in: 'header' };
    const management = buildManagementApiBaseDocument(paths, new Set(), adminEndpoint);
    const experience = buildExperienceApiBaseDocument(paths, new Set(), adminEndpoint);
    expect(management.paths['/api/.well-known/experience']?.get?.parameters).toMatchObject([
      parameter,
    ]);
    expect(management.paths['/api/.well-known/sign-in-exp']?.get?.parameters).toMatchObject([
      parameter,
    ]);
    expect(experience.paths['/api/experience']?.put?.parameters).toMatchObject([parameter]);
    const customer = buildExperienceApiBaseDocument(paths, new Set(), 'https://tenant.example.com');
    expect(JSON.stringify(customer)).not.toContain(header);
    configure({ SMOKE_TEST_GITHUB_TRUST: undefined });
    expect(
      JSON.stringify(buildManagementApiBaseDocument(paths, new Set(), adminEndpoint))
    ).not.toContain(header);
  });

  it('never replaces a customer tenant or another CAPTCHA provider', async () => {
    const ctx = { get: jest.fn().mockReturnValue(token), set: jest.fn() };
    const geetest = {
      ...provider,
      config: { ...provider.config, type: CaptchaType.Geetest } as const,
    };
    await expect(resolveCaptchaProvider(mockCaptchaProvider, ctx)).resolves.toBe(
      mockCaptchaProvider
    );
    await expect(resolveCaptchaProvider(geetest, ctx)).resolves.toBe(geetest);
    expect(fetch).not.toHaveBeenCalled();
  });
});
