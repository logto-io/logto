import { ManagementApiScope, type Role, type Scope } from '@logto/schemas';

import { authedAdminApi } from '#src/api/api.js';
import { deleteRole } from '#src/api/role.js';
import { logtoConsoleUrl as logtoConsoleUrlString } from '#src/constants.js';
import { allReadOnlyManagementApiScopes } from '#src/helpers/management-api-scopes.js';
import {
  expectModalWithTitle,
  expectToClickModalAction,
  goToAdminConsole,
  waitForToast,
} from '#src/ui-helpers/index.js';
import {
  appendPathname,
  cls,
  dcls,
  devFeatureTest,
  expectNavigation,
  generateRoleName,
} from '#src/utils.js';

await page.setViewport({ width: 1920, height: 1080 });

devFeatureTest.describe('Console scoped Management API role configuration', () => {
  const logtoConsoleUrl = new URL(logtoConsoleUrlString);
  const managementApiResourceName = 'Logto Management API';
  const roleName = generateRoleName();
  const roleDescription = 'Read-only Management API role created via shortcut';
  const readOnlyCount = allReadOnlyManagementApiScopes.length;

  /* eslint-disable @silverhand/fp/no-let -- tracked for cleanup in afterAll */
  let createdRoleId: string | undefined;
  /* eslint-enable @silverhand/fp/no-let */

  beforeAll(async () => {
    await goToAdminConsole();
  });

  afterAll(async () => {
    if (createdRoleId) {
      await Promise.allSettled([deleteRole(createdRoleId)]);
    }
  });

  it('toggles all read-only Management API scopes and creates a read-only role', async () => {
    await expectNavigation(page.goto(appendPathname('/console/roles', logtoConsoleUrl).href));
    await expect(page).toMatchElement(
      'div[class$=main] div[class$=headline] div[class$=titleEllipsis]',
      { text: 'Roles' }
    );

    await expect(page).toClick('div[class$=headline] button span', { text: 'Create role' });
    await expectModalWithTitle(page, 'Create role');

    await expect(page).toClick('div[class*=radioGroup][class$=roleTypes] div[class$=content]', {
      text: 'Machine-to-machine',
    });

    await expect(page).toFillForm('.ReactModalPortal form', {
      name: roleName,
      description: roleDescription,
    });

    // Expand Logto Management API and confirm grouped sections render.
    await expect(page).toClick(
      '.ReactModalPortal div[class$=resourceItem] div[class$=title] div[class$=name]',
      { text: managementApiResourceName }
    );
    await expect(page).toMatchElement(`.ReactModalPortal span${cls('scopeGroupTitle')}`, {
      text: 'Full access',
    });
    await expect(page).toMatchElement(`.ReactModalPortal span${cls('scopeGroupTitle')}`, {
      text: 'Read-only',
    });
    await expect(page).toMatchElement(`.ReactModalPortal span${cls('scopeGroupTitle')}`, {
      text: 'Write',
    });

    // Select a write scope first to verify the read-only shortcut preserves unrelated selections.
    await expect(page).toClick(
      '.ReactModalPortal div[class$=resourceItem] div[class$=sourceScopeItem] div[role=button]',
      { text: ManagementApiScope.CreateHooks }
    );
    await expect(page).toMatchElement(`.ReactModalPortal span${cls('added')}`, {
      text: '1 permission added',
    });

    // Click "Select all read-only scopes": selects every `read:*` scope alongside `create:hooks`.
    await expect(page).toClick(`.ReactModalPortal button${cls('readOnlyActionButton')}`, {
      text: 'Select all read-only scopes',
    });
    await expect(page).toMatchElement(`.ReactModalPortal button${cls('readOnlyActionButton')}`, {
      text: 'Deselect all read-only scopes',
    });
    await expect(page).toMatchElement(`.ReactModalPortal span${cls('added')}`, {
      text: `${readOnlyCount + 1} permissions added`,
    });

    // Click "Deselect all read-only scopes": unchecks `read:*` while keeping `create:hooks`.
    await expect(page).toClick(`.ReactModalPortal button${cls('readOnlyActionButton')}`, {
      text: 'Deselect all read-only scopes',
    });
    await expect(page).toMatchElement(`.ReactModalPortal button${cls('readOnlyActionButton')}`, {
      text: 'Select all read-only scopes',
    });
    await expect(page).toMatchElement(`.ReactModalPortal span${cls('added')}`, {
      text: '1 permission added',
    });

    // Switching role type to User hides Logto Management API and clears selected MAPI scopes.
    await expect(page).toClick('div[class*=radioGroup][class$=roleTypes] div[class$=content]', {
      text: 'User',
    });
    await expect(page).toMatchElement(`.ReactModalPortal span${cls('added')}`, {
      text: '0 permissions added',
    });

    // Switch back to Machine-to-machine, expand Management API, select all read-only scopes, and save.
    await expect(page).toClick('div[class*=radioGroup][class$=roleTypes] div[class$=content]', {
      text: 'Machine-to-machine',
    });
    await expect(page).toClick(
      '.ReactModalPortal div[class$=resourceItem] div[class$=title] div[class$=name]',
      { text: managementApiResourceName }
    );
    await expect(page).toClick(`.ReactModalPortal button${cls('readOnlyActionButton')}`, {
      text: 'Select all read-only scopes',
    });
    await expect(page).toMatchElement(`.ReactModalPortal span${cls('added')}`, {
      text: `${readOnlyCount} permissions added`,
    });

    await expectToClickModalAction(page, 'Create role');
    await waitForToast(page, {
      text: `The role ${roleName} has been successfully created.`,
    });

    await expectModalWithTitle(page, `Assign machine-to-machine apps to ${roleName}`);
    await expectToClickModalAction(page, 'Skip for now');

    await expect(page).toMatchElement(`${dcls('header')} ${dcls('metadata')} ${dcls('name')}`, {
      text: roleName,
    });

    // Verify persisted scopes via Management API match the full read-only scope set exactly.
    const roles = await authedAdminApi
      .get('roles', { searchParams: { search: `%${roleName}%` } })
      .json<Role[]>();
    const createdRole = roles.find(({ name }) => name === roleName);
    expect(createdRole).toBeDefined();
    // eslint-disable-next-line @silverhand/fp/no-mutation -- record ID for afterAll cleanup
    createdRoleId = createdRole?.id;

    const assignedScopes = await authedAdminApi
      .get(`roles/${createdRole!.id}/scopes`, { searchParams: { page_size: '100' } })
      .json<Scope[]>();
    expect(new Set(assignedScopes.map(({ name }) => name))).toEqual(
      new Set(allReadOnlyManagementApiScopes)
    );
  });
});
