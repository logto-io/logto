import { ApplicationType, readOnlyAccessHeader } from '@logto/schemas';
import { createMockPool, createMockQueryResult, sql } from '@silverhand/slonik';

import { mockApplication } from '#src/__mocks__/index.js';
import koaReadOnlyAccess from '#src/middleware/koa-read-only-access.js';
import createApplicationSignInExperienceQueries from '#src/queries/application-sign-in-experience.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { MockTenant } from '#src/test-utils/tenant.js';
import { createRequester, expectSqlAssert, type QueryType } from '#src/utils/test-utils.js';

import applicationRoutes from './application.js';

const { jest } = import.meta;

const samlApp = {
  ...mockApplication,
  id: 'saml',
  type: ApplicationType.SAML,
  secret: 'legacy',
  oidcClientMetadata: { redirectUris: ['https://example.com/acs'], postLogoutRedirectUris: [] },
};

const setup = () => {
  const findApplications = jest.fn(async () => [mockApplication, samlApp]);
  const countApplications = jest.fn(async () => ({ count: 12 }));
  const query: jest.MockedFunction<QueryType> = jest.fn();
  const tenantContext = new MockTenant(undefined, {
    applications: { findApplications, countApplications },
    applicationSignInExperiences: createApplicationSignInExperienceQueries(
      createMockPool({ query })
    ),
  });
  const request = createRequester({
    tenantContext,
    authedRoutes: [(router) => router.use(koaReadOnlyAccess()), applicationRoutes],
  });
  return { request, findApplications, countApplications, query };
};

afterEach(resetDevFeaturesEnabled);

it('loads only the page IDs in one branding query', async () => {
  const { request, findApplications, countApplications, query } = setup();
  const expected = sql`
    select "application_id", "branding"
    from "application_sign_in_experiences"
    where "application_id" = any(${sql.array([mockApplication.id, samlApp.id], 'varchar')})
  `;
  query.mockImplementationOnce(async (statement, values) => {
    expectSqlAssert(statement, expected.sql);
    expect(values).toEqual(expected.values);
    return createMockQueryResult([]);
  });

  const response = await request
    .get('/applications?page=3&page_size=2&includeBranding=true')
    .set(readOnlyAccessHeader, 'true')
    .expect(200);

  expect(countApplications).toHaveBeenCalledTimes(1);
  expect(findApplications).toHaveBeenCalledTimes(1);
  expect(findApplications).toHaveBeenCalledWith(expect.anything(), { limit: 2, offset: 4 });
  expect(query).toHaveBeenCalledTimes(1);
  expect(response.headers['total-number']).toBe('12');
  expect(response.body).toMatchObject([
    { id: mockApplication.id, branding: {} },
    {
      id: samlApp.id,
      branding: {},
      oidcClientMetadata: { redirectUris: [], postLogoutRedirectUris: [] },
    },
  ]);
  expect(response.body[0]).not.toHaveProperty('secret');
  expect(response.body[1]).not.toHaveProperty('secret');
});

it.each(['', '?includeBranding=false', '?page=1', '?page=1&includeBranding=false'])(
  'skips branding for GET /applications%s',
  async (search) => {
    const { request, query } = setup();
    const response = await request.get('/applications' + search).expect(200);
    expect(response.body[0]).not.toHaveProperty('branding');
    expect(response.body[1]).toHaveProperty('secret', samlApp.secret);
    expect(query).not.toHaveBeenCalled();
  }
);

it('skips the branding query for an empty page', async () => {
  const { request, findApplications, query } = setup();
  findApplications.mockResolvedValueOnce([]);
  await request.get('/applications?page=4&includeBranding=true').expect(200, []);
  expect(query).not.toHaveBeenCalled();
});

it('fails the request when the branding query fails', async () => {
  const { request, query } = setup();
  query.mockRejectedValueOnce(new Error('Query failed'));
  await request.get('/applications?page=1&includeBranding=true').expect(500);
  expect(query).toHaveBeenCalledTimes(1);
});

it.each([
  'includeBranding=true',
  'includeBranding=true&page=0',
  'includeBranding=true&page_size=101',
  'includeBranding=invalid&page=1',
])('rejects %s before querying', async (params) => {
  const { request, findApplications, countApplications, query } = setup();
  await request.get('/applications?' + params).expect(400);
  expect(findApplications).not.toHaveBeenCalled();
  expect(countApplications).not.toHaveBeenCalled();
  expect(query).not.toHaveBeenCalled();
});

it('ignores the opt-in when application list icons are disabled', async () => {
  setDevFeaturesEnabled(false);
  const { request, query } = setup();
  const response = await request.get('/applications?page=1&includeBranding=true').expect(200);
  expect(response.body[0]).not.toHaveProperty('branding');
  expect(query).not.toHaveBeenCalled();
});
