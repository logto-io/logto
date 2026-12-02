import { LogResult } from '@logto/schemas';

import { sanitizeLogContextPayload, sanitizeSensitiveDataRecord } from './sensitive-data.js';

describe('sanitizeSensitiveDataRecord', () => {
  it('uses one canonical policy for omitted, masked, and explicitly safe fields', () => {
    const nul = String.fromCodePoint(0);

    expect(
      sanitizeSensitiveDataRecord({
        javaScript: 'private script',
        scriptResult: 'private script result',
        environmentVariablesBackup: { TOKEN: 'private environment value' },
        [`pass${nul}word`]: 'private password',
        hasPassword: true,
        passwordVerified: 'private password status',
        applicationSecret: { name: 'rotation-2' },
        unsafeApplicationSecret: { name: 'rotation-2', value: 'private application secret' },
        note: `safe${nul}value`,
      })
    ).toEqual({
      password: '******',
      hasPassword: true,
      passwordVerified: '******',
      applicationSecret: { name: 'rotation-2' },
      unsafeApplicationSecret: '******',
      note: 'safevalue',
    });
  });

  it('masks MFA backup codes and keeps other codes readable', () => {
    expect(
      sanitizeSensitiveDataRecord({
        verification: { type: 'BackupCode', backupCodes: ['a1b2c3d4e5'] },
        bindMfa: { type: 'BackupCode', codes: ['a1b2c3d4e5'] },
        customData: { codes: ['promo-1'] },
        error: { code: 'session.mfa.invalid_backup_code' },
      })
    ).toEqual({
      verification: { type: 'BackupCode', backupCodes: '******' },
      bindMfa: { type: 'BackupCode', codes: '******' },
      customData: { codes: ['promo-1'] },
      error: { code: 'session.mfa.invalid_backup_code' },
    });
  });
});

describe('sanitizeLogContextPayload', () => {
  it.each([
    'Interaction.SignIn.Verification.BackupCode.Submit',
    'Interaction.Register.Verification.BackupCode.Submit',
    'Interaction.ForgotPassword.Verification.BackupCode.Submit',
  ])('masks submitted backup code in %s and preserves diagnostic codes', (key) => {
    const metadata = {
      key,
      result: LogResult.Error,
      error: { code: 'session.identifier_not_found' },
    };

    expect(
      sanitizeLogContextPayload({
        ...metadata,
        payload: { code: 'a1b2c3d4e5' },
      })
    ).toEqual({
      ...metadata,
      payload: { code: '******' },
    });

    expect(sanitizeLogContextPayload({ ...metadata, payload: {} })).toEqual({
      ...metadata,
      payload: {},
    });
  });

  it('masks SAML callback assertion context while preserving query and diagnostic metadata', () => {
    const metadata = {
      key: 'SamlApplication.Callback',
      result: LogResult.Error,
      error: { code: 'oidc.invalid_redirect_uri' },
    };
    const entityEndpoint = 'https://example.com/acs';
    const query = { code: 'oidc-code', state: 'oidc-state' };

    expect(
      sanitizeLogContextPayload({
        ...metadata,
        context: 'encoded-assertion',
        entityEndpoint,
        query,
      })
    ).toEqual({
      ...metadata,
      context: '******',
      entityEndpoint,
      query,
    });
  });

  it('masks ssoSessionId in IdpInitiatedSso.Create while keeping connectorId and assertionContent readable', () => {
    const assertionContent = {
      nameId: 'user@example.com',
      attributes: { email: 'user@example.com' },
    };

    expect(
      sanitizeLogContextPayload({
        key: 'Interaction.SignIn.Verification.IdpInitiatedSso.Create',
        result: LogResult.Success,
        connectorId: 'sso-connector-1',
        ssoSessionId: 'sso-session-secret-id',
        assertionContent,
      })
    ).toEqual({
      key: 'Interaction.SignIn.Verification.IdpInitiatedSso.Create',
      result: LogResult.Success,
      connectorId: 'sso-connector-1',
      ssoSessionId: '******',
      assertionContent,
    });
  });

  it('preserves context, code, and ssoSessionId on unrelated log keys', () => {
    const hookPayload = {
      key: 'TriggerHook.User.Created',
      result: LogResult.Success,
      deliveryId: 'delivery-1',
      context: 'delivery context',
      ssoSessionId: 'custom-session-id',
      payload: { code: 'customer-code' },
    };
    const emailCodePayload = {
      key: 'Interaction.SignIn.Verification.EmailVerificationCode.Submit',
      result: LogResult.Success,
      payload: {
        identifier: { type: 'email', value: 'user@example.com' },
        verificationId: 'verification-1',
        code: '123456',
      },
    };
    const ssoContinuationPayload = {
      key: 'Interaction.SignIn.Identifier.SingleSignOn.Create',
      result: LogResult.Success,
      connectorId: 'sso-connector-1',
      idpInitiatedSamlSsoSession: {
        id: 'sso-session-1',
        connectorId: 'sso-connector-1',
        assertionContent: { nameId: 'user@example.com' },
        expiresAt: 1_700_000_000_000,
      },
    };

    expect(sanitizeLogContextPayload(hookPayload)).toEqual(hookPayload);
    expect(sanitizeLogContextPayload(emailCodePayload)).toEqual(emailCodePayload);
    expect(sanitizeLogContextPayload(ssoContinuationPayload)).toEqual(ssoContinuationPayload);
  });
});
