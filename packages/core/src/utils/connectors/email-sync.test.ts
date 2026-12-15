import { type ConnectorConfigFormItem, ConnectorConfigFormItemType } from '@logto/connector-kit';
import { SsoProviderType } from '@logto/schemas';

import { mockMetadata } from '#src/__mocks__/index.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';

import {
  canDefaultSocialEmailSync,
  defaultsEnabled,
  forCreate,
  forReplacement,
  isEmailSyncSwitch,
  supportsSsoEmailSync,
} from './email-sync.js';

afterEach(resetDevFeaturesEnabled);

describe('email sync eligibility', () => {
  const item = {
    key: 'disableEmailSync',
    type: ConnectorConfigFormItemType.Switch,
    label: 'Disable email sync',
  } satisfies ConnectorConfigFormItem;

  it.each([
    'amazon-universal',
    'azuread-universal',
    'dingtalk-web',
    'facebook-universal',
    'feishu-web',
    'naver-universal',
    'oauth2',
    'saml',
    'wecom-universal',
  ])('supports %s with the installed switch', (id) => {
    expect(canDefaultSocialEmailSync({ ...mockMetadata, id, formItems: [item] })).toBe(true);
  });

  it('matches only the email sync switch', () => {
    expect(isEmailSyncSwitch(item)).toBe(true);
    expect(isEmailSyncSwitch({ ...item, key: 'trustUnverifiedEmail' })).toBe(false);
    expect(isEmailSyncSwitch({ ...item, type: ConnectorConfigFormItemType.Text })).toBe(false);
  });

  it('excludes unknown factories and packages without the switch', () => {
    expect(canDefaultSocialEmailSync({ ...mockMetadata, formItems: [item] })).toBe(false);
    expect(canDefaultSocialEmailSync({ ...mockMetadata, id: 'saml' })).toBe(false);
    expect(
      canDefaultSocialEmailSync({
        ...mockMetadata,
        id: 'saml',
        formItems: [{ ...item, key: 'trustUnverifiedEmail' }],
      })
    ).toBe(false);
  });

  it('only supports enterprise SAML', () => {
    expect(supportsSsoEmailSync(SsoProviderType.SAML)).toBe(true);
    expect(supportsSsoEmailSync(SsoProviderType.OIDC)).toBe(false);
  });
});

describe('forCreate', () => {
  it('defaults omitted choices on supported connectors and drafts', () => {
    setDevFeaturesEnabled(true);
    expect(defaultsEnabled()).toBe(true);
    expect(forCreate(undefined, true)).toStrictEqual({ disableEmailSync: true });
    expect(forCreate({ clientId: 'a' }, true)).toStrictEqual({
      clientId: 'a',
      disableEmailSync: true,
    });
    expect(forCreate(undefined, false)).toBeUndefined();
    expect(forCreate({ clientId: 'a' }, false)).toStrictEqual({ clientId: 'a' });
  });

  it('leaves omitted choices absent before rollout', () => {
    setDevFeaturesEnabled(false);
    expect(defaultsEnabled()).toBe(false);
    expect(forCreate(undefined, true)).toBeUndefined();
    expect(forCreate({ clientId: 'a' }, true)).toStrictEqual({ clientId: 'a' });
  });
});

describe.each([true, false])('with dev features %s', (enabled) => {
  const config = { clientId: 'new' };

  beforeEach(() => {
    setDevFeaturesEnabled(enabled);
  });

  it.each([true, false])('honors an explicit %s on create', (disableEmailSync) => {
    expect(forCreate({ disableEmailSync }, true)).toStrictEqual({ disableEmailSync });
  });

  it.each([true, false])('carries over only the saved %s on replacement', (disableEmailSync) => {
    const stored = { oldSecret: 'old', disableEmailSync };
    expect(forReplacement(config, stored, true)).toStrictEqual({
      clientId: 'new',
      disableEmailSync,
    });
    expect(forReplacement({ disableEmailSync: !disableEmailSync }, stored, true)).toStrictEqual({
      disableEmailSync: !disableEmailSync,
    });
    expect(forReplacement(undefined, stored, true)).toBeUndefined();
    expect(forReplacement(config, stored, false)).toStrictEqual({ clientId: 'new' });
  });

  it('preserves legacy omissions and ignores non-boolean values', () => {
    expect(forReplacement(config, {}, true)).toStrictEqual({ clientId: 'new' });
    expect(forReplacement(config, { disableEmailSync: 'false' }, true)).toStrictEqual({
      clientId: 'new',
    });
  });
});
