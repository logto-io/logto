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

  it('masks MFA backup codes and keeps absent or unrelated codes readable', () => {
    expect(
      sanitizeSensitiveDataRecord({
        verification: { type: 'BackupCode', backupCodes: ['a1b2c3d4e5'], code: 'a1b2c3d4e5' },
        enrollment: { type: 'BackupCode', code: undefined },
        bindMfa: { type: 'BackupCode', codes: ['a1b2c3d4e5'] },
        customData: { codes: ['promo-1'] },
        error: { code: 'session.mfa.invalid_backup_code' },
      })
    ).toEqual({
      verification: { type: 'BackupCode', backupCodes: '******', code: '******' },
      enrollment: { type: 'BackupCode', code: undefined },
      bindMfa: { type: 'BackupCode', codes: '******' },
      customData: { codes: ['promo-1'] },
      error: { code: 'session.mfa.invalid_backup_code' },
    });
  });
});

describe('sanitizeLogContextPayload', () => {
  it.each([
    'Interaction.SignIn.Identifier.VerificationCode.Submit',
    'Interaction.SignIn.Verification.EmailVerificationCode.Submit',
    'Interaction.Register.Verification.PhoneVerificationCode.Submit',
    'Interaction.SignIn.Verification.MfaEmailVerificationCode.Submit',
    'Interaction.SignIn.Verification.MfaPhoneVerificationCode.Submit',
    'Interaction.SignIn.Verification.BackupCode.Submit',
    'Interaction.SignIn.Verification.Totp.Submit',
  ])('masks submitted codes in %s and preserves diagnostic codes', (key) => {
    const content = {
      identifier: { type: 'email', value: 'user@example.com' },
      verificationId: 'verification-1',
    };
    const metadata = {
      key,
      result: LogResult.Error,
      error: { code: 'verification_code.code_mismatch' },
      deliveryId: 'delivery-1',
      details: { code: 'diagnostic-code' },
    };

    expect(
      sanitizeLogContextPayload({
        ...metadata,
        verificationCode: '123456',
        payload: { ...content, code: '123456' },
      })
    ).toEqual({
      ...metadata,
      verificationCode: '******',
      payload: { ...content, code: '******' },
    });
  });

  it('masks SAML callback assertions and query codes while preserving diagnostic metadata', () => {
    const metadata = {
      key: 'SamlApplication.Callback',
      result: LogResult.Error,
      error: { code: 'oidc.invalid_redirect_uri' },
    };
    const entityEndpoint = 'https://example.com/acs';

    expect(
      sanitizeLogContextPayload({
        ...metadata,
        context: 'encoded-assertion',
        entityEndpoint,
        query: { code: 'oidc-code', state: 'oidc-state' },
      })
    ).toEqual({
      ...metadata,
      context: '******',
      entityEndpoint,
      query: { code: '******', state: 'oidc-state' },
    });

    expect(
      sanitizeLogContextPayload({
        ...metadata,
        context: { SAMLResponse: 'encoded-assertion', entityEndpoint },
      })
    ).toEqual({ ...metadata, context: { SAMLResponse: '******', entityEndpoint } });
  });

  it('masks IdP-initiated SAML assertions and session IDs while keeping connectorId readable', () => {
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
      assertionContent: '******',
    });

    expect(
      sanitizeLogContextPayload({
        key: 'Interaction.SignIn.Identifier.SingleSignOn.Create',
        result: LogResult.Success,
        connectorId: 'sso-connector-1',
        idpInitiatedSamlSsoSession: {
          id: 'sso-session-secret-id',
          connectorId: 'sso-connector-1',
          assertionContent,
          expiresAt: 1_700_000_000_000,
        },
      })
    ).toEqual({
      key: 'Interaction.SignIn.Identifier.SingleSignOn.Create',
      result: LogResult.Success,
      connectorId: 'sso-connector-1',
      idpInitiatedSamlSsoSession: {
        id: '******',
        connectorId: 'sso-connector-1',
        assertionContent: '******',
        expiresAt: 1_700_000_000_000,
      },
    });
  });

  it('preserves unrelated context and code fields', () => {
    const payload = {
      key: 'TriggerHook.User.Created',
      result: LogResult.Success,
      deliveryId: 'delivery-1',
      context: 'delivery context',
      payload: { code: 'customer-code' },
      response: { code: 'status-code' },
    };

    expect(sanitizeLogContextPayload(payload)).toEqual(payload);
  });
});
