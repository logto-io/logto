import {
  captchaConfigGuard,
  CaptchaType,
  classify,
  Hooks,
  PersonalAccessTokens,
  PredefinedScope,
  SignInExperiences,
  SsoConnectors,
} from '@logto/schemas';
import { createMockUtils } from '@logto/shared/esm';
import { z } from 'zod';

import RequestError from '#src/errors/RequestError/index.js';
import { emptyMiddleware, createContextWithRouteParameters } from '#src/utils/test-utils.js';

import { type WithAuthContext } from './koa-auth/types.js';

const { jest } = import.meta;
const { mockEsm } = createMockUtils(jest);

mockEsm('koa-body', () => ({ koaBody: emptyMiddleware }));
const { default: koaGuard } = await import('./koa-guard.js');

const expectMaskedRejection = async (run: Promise<unknown>, expectedPath: string) => {
  const error = await run.catch((error_: unknown) => error_);
  expect(error).toBeInstanceOf(RequestError);
  if (error instanceof RequestError) {
    expect(error.code).toBe('guard.invalid_input');
    expect(error.status).toBe(400);
    expect(error.details).toContain(expectedPath);
  }
};

describe('scoped Management API schemas', () => {
  const baseCtx = createContextWithRouteParameters();
  const scopedAuth = {
    type: 'app',
    id: 'test-app',
    isManagementApi: true,
    scopes: new Set(['update:sign_in_experience']),
  } satisfies WithAuthContext['auth'];
  const allAuth = { ...scopedAuth, scopes: new Set<string>([PredefinedScope.All]) };

  const signInExperienceBody = SignInExperiences.createGuard
    .pick({ id: true, customContent: true, customCss: true })
    .omit({ id: true })
    .merge(z.object({ hideLogtoBranding: z.boolean() }))
    .partial();

  const makeRequest = <Body extends typeof baseCtx.request.body>(
    body: Body,
    auth: WithAuthContext['auth'] = scopedAuth
  ) => ({
    ...baseCtx,
    auth,
    request: { ...baseCtx.request, body },
    response: { ...baseCtx.response, status: 200 },
    guard: { body, query: undefined, params: undefined, files: undefined },
  });

  const makeResponse = <Body>(body: Body, auth: WithAuthContext['auth'] = scopedAuth) => ({
    ...baseCtx,
    auth,
    body,
    response: { ...baseCtx.response, body },
    guard: { body: undefined, query: undefined, params: undefined, files: undefined },
  });

  const restrictedBodies: Array<z.infer<typeof signInExperienceBody>> = [
    { customContent: { '/sign-in': '<p>Welcome</p>' } },
    { customContent: {} },
    { customCss: null },
    { customCss: '' },
  ];

  it.each(restrictedBodies)(
    'rejects a code-bearing field before the handler runs for %j',
    async (body) => {
      const next = jest.fn();
      await expect(
        koaGuard({ body: signInExperienceBody, status: 200 })(makeRequest(body), next)
      ).rejects.toMatchObject({
        code: 'auth.forbidden',
        status: 403,
        data: { requiredScopes: [PredefinedScope.All] },
      });
      expect(next).not.toHaveBeenCalled();
    }
  );

  it('allows scoped updates with the code-bearing fields omitted', async () => {
    const next = jest.fn();
    const ctx = makeRequest({ hideLogtoBranding: true });
    await koaGuard({ body: signInExperienceBody, status: 200 })(ctx, next);
    expect(next).toHaveBeenCalledTimes(1);
    expect(ctx.guard.body).toEqual({ hideLogtoBranding: true });
  });

  it.each([allAuth, { ...scopedAuth, isManagementApi: false }])(
    'allows existing code-bearing updates for %j',
    async (auth) => {
      const next = jest.fn();
      const ctx = makeRequest({ customContent: {} }, auth);
      await koaGuard({ body: signInExperienceBody, status: 200 })(ctx, next);
      expect(next).toHaveBeenCalledTimes(1);
      expect(ctx.guard.body).toEqual({ customContent: {} });
    }
  );

  it('masks the generated credential fields through arrays and ordinary and discriminated unions', async () => {
    const credential = classify(z.string(), { type: 'credential' });
    const response = z.object({
      tokens: PersonalAccessTokens.guard.pick({ name: true, value: true }).array(),
      connector: SsoConnectors.guard.pick({ config: true }),
      captcha: captchaConfigGuard,
      nested: z
        .object({
          secret: z.string().pipe(credential).or(z.null()),
          nullable: credential.nullable(),
          env: z.record(credential).transform((env) => env),
        })
        .or(z.object({ fallback: z.boolean() })),
      keyIds: classify(z.string().array(), { type: 'credential' }),
    });
    const body = {
      tokens: [{ name: 'build', value: 'pat-credential' }],
      connector: { config: { clientSecret: 'connector-credential' } },
      captcha: { type: CaptchaType.Turnstile, siteKey: 'public', secretKey: 'captcha-credential' },
      nested: {
        secret: 'pipeline-credential',
        nullable: null,
        env: { FIRST: 'canary', SECOND: '' },
      },
      keyIds: ['array-credential'],
    } satisfies z.infer<typeof response>;
    const ctx = makeResponse(body, { ...scopedAuth, isReadOnly: true });

    await koaGuard({ response })(ctx, jest.fn());

    expect(ctx.body).toEqual({
      tokens: [{ name: 'build', value: '******' }],
      connector: { config: {} },
      captcha: { type: CaptchaType.Turnstile, siteKey: 'public', secretKey: '******' },
      nested: { secret: '******', nullable: null, env: { FIRST: '******', SECOND: '' } },
      keyIds: [],
    });
    expect(body.tokens[0]?.value).toBe('pat-credential');
  });

  it('returns a minted signing key and masks all hook header values while keeping names', async () => {
    const response = Hooks.guard.pick({ signingKey: true, config: true });
    const body = {
      signingKey: 'new-signing-key',
      config: {
        url: 'https://example.com',
        headers: { Authorization: 'canary', Cookie: 'canary', 'X-Locale': 'en' },
      },
    };
    const ctx = makeResponse(body);
    await koaGuard({ response, allowUnmaskedCredentials: ['signingKey'] })(ctx, jest.fn());
    expect(ctx.body).toEqual({
      ...body,
      config: {
        ...body.config,
        headers: { Authorization: '******', Cookie: '******', 'X-Locale': '******' },
      },
    });
  });

  it('rejects masked credential placeholders in scoped request bodies before the handler runs', async () => {
    const hookPatchBody = Hooks.createGuard.omit({ id: true, signingKey: true }).partial();
    const next = jest.fn();

    await expectMaskedRejection(
      koaGuard({ body: hookPatchBody, status: [200, 404] })(
        makeRequest({
          config: {
            url: 'https://example.com',
            headers: { Authorization: '******' },
          },
        }),
        next
      ),
      'config.headers.Authorization'
    );

    await expectMaskedRejection(
      koaGuard({ body: z.object({ config: captchaConfigGuard }), status: 200 })(
        makeRequest({
          config: { type: CaptchaType.Turnstile as const, siteKey: 'public', secretKey: '******' },
        }),
        next
      ),
      'config.secretKey'
    );

    await expectMaskedRejection(
      koaGuard({ body: SsoConnectors.createGuard.pick({ config: true }), status: 200 })(
        makeRequest({ config: { nested: { clientSecret: '******' } } }),
        next
      ),
      'config'
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('allows real credential values for scoped callers and placeholders for all or non-Management API callers', async () => {
    const hookPatchBody = Hooks.createGuard.omit({ id: true, signingKey: true }).partial();

    const scopedNext = jest.fn();
    await koaGuard({ body: hookPatchBody, status: [200, 404] })(
      makeRequest({
        config: {
          url: 'https://example.com',
          headers: { Authorization: 'Bearer real-token' },
        },
      }),
      scopedNext
    );
    expect(scopedNext).toHaveBeenCalledTimes(1);

    for (const auth of [allAuth, { ...scopedAuth, isManagementApi: false }]) {
      const next = jest.fn();
      // eslint-disable-next-line no-await-in-loop -- sequential test assertions
      await koaGuard({ body: hookPatchBody, status: [200, 404] })(
        makeRequest(
          {
            config: {
              url: 'https://example.com',
              headers: { Authorization: '******' },
            },
          },
          auth
        ),
        next
      );
      expect(next).toHaveBeenCalledTimes(1);
    }
  });

  it.each([allAuth, { ...scopedAuth, isManagementApi: false }])(
    'keeps the parsed response unchanged for %j',
    async (auth) => {
      const response = PersonalAccessTokens.guard.pick({ value: true });
      const ctx = makeResponse({ value: 'pat-credential' }, auth);
      await koaGuard({ response })(ctx, jest.fn());
      expect(ctx.body.value).toBe('pat-credential');
    }
  );
});
