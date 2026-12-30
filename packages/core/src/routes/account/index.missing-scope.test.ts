import { UserScope } from '@logto/core-kit';
import { AccountCenterControlValue, type AccountCenter } from '@logto/schemas';
import { pickDefault } from '@logto/shared/esm';

import { mockUser } from '#src/__mocks__/index.js';
import koaErrorHandler from '#src/middleware/koa-error-handler.js';
import koaI18next from '#src/middleware/koa-i18next.js';
import type Queries from '#src/tenants/Queries.js';
import { MockTenant, type Partial2 } from '#src/test-utils/tenant.js';
import { createRequester } from '#src/utils/test-utils.js';

const { jest } = import.meta;

const updateUserById = jest.fn();
const deleteUserIdentity = jest.fn();

const mockedQueries = {
  users: { updateUserById, deleteUserIdentity },
  accountCenters: {
    findDefaultAccountCenter: jest.fn(
      async (): Promise<AccountCenter> => ({
        tenantId: mockUser.tenantId,
        id: 'default',
        enabled: true,
        fields: {
          name: AccountCenterControlValue.Edit,
          customData: AccountCenterControlValue.Edit,
          profile: AccountCenterControlValue.Edit,
          email: AccountCenterControlValue.Edit,
          phone: AccountCenterControlValue.Edit,
          social: AccountCenterControlValue.Edit,
        },
        webauthnRelatedOrigins: [],
        deleteAccountUrl: null,
        customCss: null,
        profileFields: [],
        maximumAuthenticationAgeInSeconds: 600,
      })
    ),
  },
} satisfies Partial2<Queries>;

const accountRoutes = await pickDefault(import('./index.js'));

type TestCase = {
  method: 'post' | 'patch' | 'delete';
  path: string;
  missing: UserScope;
  granted?: UserScope[];
  body?: Record<string, unknown>;
};

const testCases: TestCase[] = [
  { method: 'patch', path: '', missing: UserScope.Profile, body: { name: 'Foo' } },
  {
    method: 'patch',
    path: '',
    missing: UserScope.CustomData,
    granted: [UserScope.Profile],
    body: { customData: { level: 'premium' } },
  },
  { method: 'patch', path: '/profile', missing: UserScope.Profile, body: { nickname: 'Foo' } },
  {
    method: 'patch',
    path: '/profile',
    missing: UserScope.Address,
    granted: [UserScope.Profile],
    body: { address: { country: 'USA' } },
  },
  {
    method: 'post',
    path: '/primary-email',
    missing: UserScope.Email,
    body: { email: 'foo@logto.io', newIdentifierVerificationRecordId: 'record-id' },
  },
  { method: 'delete', path: '/primary-email', missing: UserScope.Email },
  {
    method: 'post',
    path: '/primary-phone',
    missing: UserScope.Phone,
    body: { phone: '15555550100', newIdentifierVerificationRecordId: 'record-id' },
  },
  { method: 'delete', path: '/primary-phone', missing: UserScope.Phone },
  { method: 'delete', path: '/identities/google', missing: UserScope.Identities },
];

describe('account routes without the required scope', () => {
  const tenantContext = new MockTenant(undefined, mockedQueries);

  const buildRequester = (scopes: Set<string>) =>
    createRequester({
      middlewares: [koaI18next(), koaErrorHandler()],
      authedRoutes: [
        (router) => {
          router.use(async (ctx, next) => {
            ctx.auth = { ...ctx.auth, id: mockUser.id, identityVerified: true, scopes };

            return next();
          });
        },
        accountRoutes as never,
      ],
      tenantContext,
    });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it.each(testCases)(
    '$method /my-account$path should return 401 without the $missing scope',
    async ({ method, path, granted = [], body }) => {
      const request = buildRequester(new Set(['openid', ...granted]));
      const response = await request[method](`/my-account${path}`).send(body);

      expect(response.body).toHaveProperty('code', 'auth.unauthorized');
      expect(response.status).toBe(401);
      expect(updateUserById).not.toHaveBeenCalled();
      expect(deleteUserIdentity).not.toHaveBeenCalled();
    }
  );
});
