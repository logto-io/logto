import {
  type ApplicationApiResponse,
  ApplicationType,
  ManagementApiScope,
  readOnlyAccessHeader,
} from '@logto/schemas';
import { type OpenAPIV3 } from 'openapi-types';

import { adminTenantApi, authedAdminApi, authedAdminTenantApi } from '#src/api/api.js';
import { setApplicationSignInExperience } from '#src/api/application-sign-in-experience.js';
import { createApplication, deleteApplication, getApplications } from '#src/api/application.js';
import { createSamlApplication, deleteSamlApplication } from '#src/api/saml-application.js';
import { expectRejects } from '#src/helpers/index.js';
import {
  createScopedM2mClient,
  expectForbiddenWithRequiredScopes,
} from '#src/helpers/management-api-scopes.js';
import { randomString } from '#src/utils.js';

const branding = {
  favicon: 'https://example.com/favicon.ico',
  darkFavicon: 'https://example.com/dark.ico',
  logoUrl: 'https://example.com/logo.png',
  darkLogoUrl: 'https://example.com/dark.png',
};
const applicationIds = new Set<string>();

const createApp = async (name: string, isThirdParty = false) => {
  const application = await createApplication(name, ApplicationType.Traditional, { isThirdParty });
  applicationIds.add(application.id);
  return application;
};

afterEach(async () => {
  await Promise.all(Array.from(applicationIds, async (id) => deleteApplication(id)));
  applicationIds.clear();
});

describe('application list branding', () => {
  it('documents the branding option and image fields', async () => {
    const { paths } = await adminTenantApi
      .get('.well-known/management.openapi.json')
      .json<OpenAPIV3.Document>();
    const operation = paths['/api/applications']?.get;

    expect(operation?.parameters).toContainEqual(
      expect.objectContaining({ name: 'includeBranding', in: 'query', required: false })
    );
    for (const field of Object.keys(branding)) {
      expect(operation?.responses['200']).toHaveProperty(
        `content.application/json.schema.items.properties.branding.properties.${field}`,
        { type: 'string', format: 'url' }
      );
    }
  });

  it('adds only saved images and preserves list order', async () => {
    const name = randomString();
    const branded = await createApp(name + '-branded');
    const unbranded = await createApp(name + '-unbranded');
    await setApplicationSignInExperience(branded.id, {
      branding,
      color: { primaryColor: '#f00' },
      customCss: 'body { background: red; }',
      displayName: 'Sign in',
      termsOfUseUrl: 'https://example.com/terms',
      privacyPolicyUrl: 'https://example.com/privacy',
    });

    const search = { search: name + '%' };
    const page = { ...search, page: '1' };
    const original = await getApplications(undefined, page);
    expect(original).toEqual([unbranded, branded]);
    await expect(
      getApplications(undefined, { ...page, includeBranding: 'false' })
    ).resolves.toEqual(original);
    await expect(
      getApplications(undefined, { ...search, includeBranding: 'false' })
    ).resolves.toEqual(original);
    await expect(getApplications(undefined, search)).resolves.toEqual(original);
    await expect(getApplications(undefined, { ...page, includeBranding: 'true' })).resolves.toEqual(
      [
        { ...unbranded, branding: {} },
        { ...branded, branding },
      ]
    );

    await setApplicationSignInExperience(branded.id, { branding: {} });
    await expect(
      getApplications(undefined, { search: branded.id, page_size: '1', includeBranding: 'true' })
    ).resolves.toEqual([{ ...branded, branding: {} }]);
  });

  it('preserves counts, pagination and third-party filters', async () => {
    const name = randomString();
    const firstParty = await createApp(name + '-first');
    const thirdParty = await createApp(name + '-third', true);
    const logo = { logoUrl: branding.logoUrl };
    await setApplicationSignInExperience(thirdParty.id, { branding: logo });

    const searchParams = { search: name + '%', page_size: '2', includeBranding: 'true' };
    const response = await authedAdminApi.get('applications', {
      searchParams: { ...searchParams, page: '2', page_size: '1' },
    });
    expect(response.headers.get('Total-Number')).toBe('2');
    await expect(response.json()).resolves.toEqual([{ ...firstParty, branding: {} }]);
    await expect(getApplications(undefined, searchParams, 'true')).resolves.toEqual([
      { ...thirdParty, branding: logo },
    ]);
    await expect(getApplications(undefined, searchParams, 'false')).resolves.toEqual([
      { ...firstParty, branding: {} },
    ]);

    const empty = await authedAdminApi.get('applications', {
      searchParams: { ...searchParams, search: name + '-missing' },
    });
    expect(empty.headers.get('Total-Number')).toBe('0');
    await expect(empty.json()).resolves.toEqual([]);
  });

  it('requires pagination for branding', async () => {
    await expectRejects(getApplications(undefined, { includeBranding: 'true' }), {
      status: 400,
      code: 'request.invalid_input',
    });
  });

  it('limits branding to the requesting tenant', async () => {
    const name = randomString();
    const app = await createApp(name);
    await setApplicationSignInExperience(app.id, { branding });
    const other = await authedAdminTenantApi
      .post('applications', { json: { name, type: ApplicationType.Traditional } })
      .json<ApplicationApiResponse>();
    try {
      const searchParams = { search: name, page: '1', includeBranding: 'true' };
      await expect(getApplications(undefined, searchParams)).resolves.toEqual([
        { ...app, branding },
      ]);
      await expect(
        authedAdminTenantApi.get('applications', { searchParams }).json()
      ).resolves.toEqual([{ ...other, branding: {} }]);
    } finally {
      await authedAdminTenantApi.delete(`applications/${other.id}`);
    }
  });

  it('hides OIDC metadata for branded SAML applications', async () => {
    const { id } = await createSamlApplication({ name: randomString() });
    try {
      await setApplicationSignInExperience(id, { branding });
      const apps = await getApplications([ApplicationType.SAML], {
        search: id,
        page: '1',
        includeBranding: 'true',
      });
      expect(apps).toMatchObject([
        {
          id,
          branding,
          oidcClientMetadata: { redirectUris: [], postLogoutRedirectUris: [] },
        },
      ]);
      expect(apps[0]).not.toHaveProperty('secret');
    } finally {
      await deleteSamlApplication(id);
    }
  });

  it('allows read:applications without sign-in permissions', async () => {
    const reader = await createScopedM2mClient([ManagementApiScope.ReadApplications]);
    try {
      const app = await createApp(randomString());
      await setApplicationSignInExperience(app.id, { branding });
      const result = await reader.api
        .get('applications', {
          searchParams: { search: app.id, page: '1', includeBranding: 'true' },
          headers: { [readOnlyAccessHeader]: 'true' },
        })
        .json();
      expect(result).toEqual([{ ...app, branding }]);
    } finally {
      await reader.cleanUp();
    }
  });

  it('requires read:applications for branding', async () => {
    const reader = await createScopedM2mClient([ManagementApiScope.ReadUsers]);
    try {
      await expectForbiddenWithRequiredScopes(
        reader.api.get('applications?page=1&includeBranding=true'),
        [ManagementApiScope.ReadApplications]
      );
    } finally {
      await reader.cleanUp();
    }
  });
});
