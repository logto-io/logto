/* eslint-disable max-lines -- Action result validation scenarios share extensive fixtures. */
import {
  type ActionMfaVerification,
  type ActionUser,
  type JwtCustomizerUserContext,
  MfaFactor,
  SignInIdentifier,
} from '@logto/schemas';

import { mockUser } from '#src/__mocks__/user.js';
import RequestError from '#src/errors/RequestError/index.js';
import { resolveActionResultValidation } from '#src/libraries/action.js';
import { WorkerThreadScriptRunner } from '#src/libraries/script-runner/worker-thread-script-runner.js';

import {
  type ValidatedPostFirstFactorVerificationActionResult,
  type ValidatedPostSignInActionResult,
  validatePostFirstFactorVerificationActionResult as validateFirstFactorResult,
  validatePostSignInActionResult as validateSignInResult,
  validatePreRegisterActionResult,
} from './action-result-validation.js';

// Resolve validations the way `ActionLibrary.runAction` does: return the result or throw.
const validatePostFirstFactorVerificationActionResult = (
  input: Parameters<typeof validateFirstFactorResult>[0]
) => resolveActionResultValidation(validateFirstFactorResult(input));
const validatePostSignInActionResult = (input: Parameters<typeof validateSignInResult>[0]) =>
  resolveActionResultValidation(validateSignInResult(input));

// Jest's asymmetric matcher is typed as `any`; the cast keeps the expected objects typed.
const anyString = expect.any(String) as string;
const signInIdentifier = {
  type: SignInIdentifier.Email,
  value: 'jane@example.com',
} as const;
const p1Event = (
  // eslint-disable-next-line @typescript-eslint/ban-types -- matches PostFirstFactorVerificationEvent.user
  user: ActionUser | null
) => ({
  user,
  identifier: signInIdentifier,
});
const actionUser: JwtCustomizerUserContext = {
  id: mockUser.id,
  username: mockUser.username,
  primaryEmail: mockUser.primaryEmail,
  primaryPhone: mockUser.primaryPhone,
  name: mockUser.name,
  avatar: mockUser.avatar,
  customData: mockUser.customData,
  identities: mockUser.identities,
  lastSignInAt: mockUser.lastSignInAt,
  createdAt: mockUser.createdAt,
  updatedAt: mockUser.updatedAt,
  profile: mockUser.profile,
  applicationId: mockUser.applicationId,
  cimdClientId: mockUser.cimdClientId,
  isSuspended: mockUser.isSuspended,
  hasPassword: true,
  ssoIdentities: [],
  mfaVerificationFactors: [],
  roles: [],
  organizations: [],
  organizationRoles: [],
};
const actionUserWithoutPassword: ActionUser = {
  ...actionUser,
  hasPassword: false,
};
const invalidCredentialsResult: ValidatedPostFirstFactorVerificationActionResult = {
  action: 'rejectInvalidCredentials',
};
const continueResult: ValidatedPostSignInActionResult = {
  action: 'continue',
};
const totpSecret = 'JBSWY3DPEHPK3PXP';
const backupCodes = [
  'd94c2f29ae',
  '74fa801bb7',
  '2cbcc9323c',
  '87299f89aa',
  '0d95df8598',
  '78eedbf35d',
  '0fa4c1fd19',
  '7384b69eb5',
  '7bf2481db7',
  'f00febc9ae',
];
const migratedMfaVerifications: ActionMfaVerification[] = [
  {
    type: MfaFactor.TOTP,
    secret: totpSecret,
  },
  {
    type: MfaFactor.BackupCode,
    codes: backupCodes,
  },
  {
    type: MfaFactor.WebAuthn,
    credentialId: 'AQIDBA',
    publicKey: 'AQIDBAUGBwgJ',
    counter: 1,
    transports: ['internal'],
    agent: 'agent',
    name: 'Laptop',
  },
];

describe('validatePostFirstFactorVerificationActionResult', () => {
  it.each([
    [],
    { action: 'createUser', user: { name: 'Jane Doe' } },
    { action: 'createUser', passwordVerified: true },
    { action: 'createUser', passwordVerified: false, user: { name: 'Jane Doe' } },
    { action: 'updateUser', passwordVerified: true, user: { id: 'not-allowed' } },
    { action: 'deleteUser', passwordVerified: true, user: { name: 'Jane Doe' } },
    {
      action: 'createUser',
      passwordVerified: true,
      user: { name: 'Jane Doe' },
      mfaVerifications: [{ type: MfaFactor.TOTP }],
    },
  ])('returns invalid-credentials rejection for invalid result %#', (result) => {
    expect(
      validatePostFirstFactorVerificationActionResult({
        event: p1Event(null),
        result,
      })
    ).toEqual(invalidCredentialsResult);
  });

  it('accepts createUser when the event user is null', () => {
    expect(
      validatePostFirstFactorVerificationActionResult({
        event: p1Event(null),
        result: {
          action: 'createUser',
          passwordVerified: true,
          user: {
            primaryEmail: 'jane@example.com',
            name: 'Jane Doe',
          },
        },
      })
    ).toEqual({
      action: 'createUser',
      user: {
        primaryEmail: 'jane@example.com',
        name: 'Jane Doe',
      },
    });
  });

  it('accepts updateUser when the event user exists', () => {
    expect(
      validatePostFirstFactorVerificationActionResult({
        event: p1Event(actionUser),
        result: {
          action: 'updateUser',
          passwordVerified: true,
          user: {
            name: 'Jane Doe',
          },
        },
      })
    ).toEqual({
      action: 'updateUser',
      userId: actionUser.id,
      user: {
        name: 'Jane Doe',
      },
    });
  });

  it('accepts onlyIfNoPassword when the event user has no password', () => {
    expect(
      validatePostFirstFactorVerificationActionResult({
        event: p1Event(actionUserWithoutPassword),
        result: {
          action: 'updateUser',
          passwordVerified: true,
          onlyIfNoPassword: true,
          user: {
            name: 'Jane Doe',
          },
        },
      })
    ).toEqual({
      action: 'updateUser',
      userId: actionUser.id,
      user: {
        name: 'Jane Doe',
      },
      onlyIfNoPassword: true,
    });
  });

  it('accepts false onlyIfNoPassword when the event user has a password', () => {
    expect(
      validatePostFirstFactorVerificationActionResult({
        event: p1Event(actionUser),
        result: {
          action: 'updateUser',
          passwordVerified: true,
          onlyIfNoPassword: false,
          user: {
            name: 'Jane Doe',
          },
        },
      })
    ).toEqual({
      action: 'updateUser',
      userId: actionUser.id,
      user: {
        name: 'Jane Doe',
      },
    });
  });

  it('ignores onlyIfNoPassword on createUser', () => {
    expect(
      validatePostFirstFactorVerificationActionResult({
        event: p1Event(null),
        result: {
          action: 'createUser',
          passwordVerified: true,
          onlyIfNoPassword: true,
          user: {
            name: 'Jane Doe',
          },
        },
      })
    ).toEqual({
      action: 'createUser',
      user: {
        name: 'Jane Doe',
      },
    });
  });

  it('rejects onlyIfNoPassword when the event user already has a password', () => {
    expect(
      validateFirstFactorResult({
        event: p1Event(actionUser),
        result: {
          action: 'updateUser',
          passwordVerified: true,
          onlyIfNoPassword: true,
          user: {
            name: 'Jane Doe',
          },
        },
      })
    ).toEqual({
      result: invalidCredentialsResult,
      rejection: { reason: 'password_already_set' },
    });
  });

  it('rejects a non-boolean onlyIfNoPassword as an invalid result with its field path', () => {
    expect(
      validateFirstFactorResult({
        event: p1Event(actionUserWithoutPassword),
        result: {
          action: 'updateUser',
          passwordVerified: true,
          onlyIfNoPassword: 'yes',
          user: {
            name: 'Jane Doe',
          },
        },
      })
    ).toEqual({
      result: invalidCredentialsResult,
      rejection: {
        reason: 'invalid_result',
        issues: [{ path: ['onlyIfNoPassword'], code: 'invalid_type' }],
      },
    });
  });

  it('accepts migrated MFA factors alongside a createUser result', () => {
    expect(
      validatePostFirstFactorVerificationActionResult({
        event: p1Event(null),
        result: {
          action: 'createUser',
          passwordVerified: true,
          user: {
            name: 'Jane Doe',
          },
          mfaVerifications: migratedMfaVerifications,
        },
      })
    ).toEqual({
      action: 'createUser',
      user: {
        name: 'Jane Doe',
      },
      mfaVerifications: [
        {
          id: anyString,
          createdAt: anyString,
          type: MfaFactor.TOTP,
          key: totpSecret,
        },
        {
          id: anyString,
          createdAt: anyString,
          type: MfaFactor.BackupCode,
          codes: backupCodes.map((code) => ({ code })),
        },
        {
          id: anyString,
          createdAt: anyString,
          type: MfaFactor.WebAuthn,
          credentialId: 'AQIDBA',
          publicKey: 'AQIDBAUGBwgJ',
          counter: 1,
          transports: ['internal'],
          agent: 'agent',
          name: 'Laptop',
        },
      ],
    });
  });

  it('accepts migrated MFA factors alongside an updateUser result', () => {
    expect(
      validatePostFirstFactorVerificationActionResult({
        event: p1Event(actionUser),
        result: {
          action: 'updateUser',
          passwordVerified: true,
          user: {},
          mfaVerifications: [
            {
              type: MfaFactor.WebAuthn,
              credentialId: 'AQIDBA',
              publicKey: 'AQIDBAUGBwgJ',
              counter: 0,
            },
          ],
        },
      })
    ).toEqual({
      action: 'updateUser',
      userId: actionUser.id,
      user: {},
      mfaVerifications: [
        {
          id: anyString,
          createdAt: anyString,
          type: MfaFactor.WebAuthn,
          credentialId: 'AQIDBA',
          publicKey: 'AQIDBAUGBwgJ',
          counter: 0,
          agent: '',
        },
      ],
    });
  });

  it('normalizes legacy TOTP secrets and accepts a partial set of unused backup codes', () => {
    expect(
      validatePostFirstFactorVerificationActionResult({
        event: p1Event(actionUser),
        result: {
          action: 'updateUser',
          passwordVerified: true,
          user: {},
          mfaVerifications: [
            { type: MfaFactor.TOTP, secret: 'jbsw y3dp ehpk 3pxp jbsw y3dp eh' },
            { type: MfaFactor.BackupCode, codes: backupCodes.slice(0, 3) },
          ],
        },
      })
    ).toEqual({
      action: 'updateUser',
      userId: actionUser.id,
      user: {},
      mfaVerifications: [
        {
          id: anyString,
          createdAt: anyString,
          type: MfaFactor.TOTP,
          key: 'JBSWY3DPEHPK3PXPJBSWY3DPEH======',
        },
        {
          id: anyString,
          createdAt: anyString,
          type: MfaFactor.BackupCode,
          codes: backupCodes.slice(0, 3).map((code) => ({ code })),
        },
      ],
    });
  });

  it.each([
    [{ type: MfaFactor.TOTP, secret: 'invalid' }, 'invalid_totp_secret'],
    [{ type: MfaFactor.BackupCode, codes: ['invalid'] }, 'invalid_backup_code_format'],
    [{ type: MfaFactor.BackupCode, codes: [] }, 'invalid_backup_code_count'],
    [
      { type: MfaFactor.BackupCode, codes: [...backupCodes, 'abcdef0123'] },
      'invalid_backup_code_count',
    ],
    [
      {
        type: MfaFactor.WebAuthn,
        credentialId: 'AQIDBA',
        publicKey: 'not base64url!',
        counter: 0,
      },
      'invalid_webauthn_credential',
    ],
  ] as const)('rejects malformed MFA credential %#', (mfaVerification, reason) => {
    expect(
      validateFirstFactorResult({
        event: p1Event(null),
        result: {
          action: 'createUser',
          passwordVerified: true,
          user: {
            name: 'Jane Doe',
          },
          mfaVerifications: [mfaVerification],
        },
      })
    ).toEqual({
      result: invalidCredentialsResult,
      rejection: {
        reason: 'invalid_mfa_verification',
        mfaVerification: { index: 0, type: mfaVerification.type, reason },
      },
    });
  });

  it('reports the first invalid MFA factor without echoing credentials', () => {
    const leakedSecret = 'leaked-totp-secret';
    const leakedBackupCode = 'leaked-backup-code';
    const validation = validateFirstFactorResult({
      event: p1Event(null),
      result: {
        action: 'createUser',
        passwordVerified: true,
        user: { name: 'Jane Doe' },
        mfaVerifications: [
          { type: MfaFactor.TOTP, secret: totpSecret },
          { type: MfaFactor.TOTP, secret: leakedSecret },
          { type: MfaFactor.BackupCode, codes: [leakedBackupCode] },
        ],
      },
    });

    expect(validation).toEqual({
      result: invalidCredentialsResult,
      rejection: {
        reason: 'invalid_mfa_verification',
        mfaVerification: { index: 1, type: MfaFactor.TOTP, reason: 'invalid_totp_secret' },
      },
    });
    expect(JSON.stringify(validation)).not.toContain(leakedSecret);
    expect(JSON.stringify(validation)).not.toContain(leakedBackupCode);
  });

  it.each([
    [
      { action: 'createUser', passwordVerified: 'leaked-literal', user: { name: 'Jane Doe' } },
      {
        reason: 'invalid_result',
        issues: [{ path: ['passwordVerified'], code: 'invalid_literal' }],
      },
    ],
    [
      {
        action: 'createUser',
        passwordVerified: true,
        user: { name: 'Jane Doe', passwordEncrypted: 'leaked-literal' },
      },
      {
        reason: 'invalid_user_patch',
        issues: [{ path: ['user'], code: 'unrecognized_keys', keys: ['passwordEncrypted'] }],
      },
    ],
  ])('reports why a malformed result is rejected without its values %#', (result, rejection) => {
    const validation = validateFirstFactorResult({ event: p1Event(null), result });

    expect(validation).toEqual({ result: invalidCredentialsResult, rejection });
    expect(JSON.stringify(validation)).not.toContain('leaked-literal');
  });

  it.each([undefined, null, {}])('declines without a rejection for no-op result %#', (result) => {
    expect(validateFirstFactorResult({ event: p1Event(null), result })).toEqual({
      result: invalidCredentialsResult,
    });
  });

  it('reports identity conflicts and identifier changes as rejections', () => {
    expect(
      validateFirstFactorResult({
        event: p1Event(actionUser),
        result: { action: 'createUser', passwordVerified: true, user: { name: 'Jane Doe' } },
      })
    ).toMatchObject({ rejection: { reason: 'identity_conflict' } });
    expect(
      validateFirstFactorResult({
        event: p1Event(actionUser),
        result: {
          action: 'updateUser',
          passwordVerified: true,
          user: { primaryEmail: 'other@example.com' },
        },
      })
    ).toMatchObject({ rejection: { reason: 'sign_in_identifier_changed' } });
  });

  it('throws identity conflict when createUser is returned for an existing event user', () => {
    expect(() =>
      validatePostFirstFactorVerificationActionResult({
        event: p1Event(actionUser),
        result: {
          action: 'createUser',
          passwordVerified: true,
          user: {
            name: 'Jane Doe',
          },
        },
      })
    ).toMatchError(new RequestError({ code: 'session.identity_conflict', status: 409 }));
  });

  it('throws identity conflict when updateUser is returned for a missing event user', () => {
    expect(() =>
      validatePostFirstFactorVerificationActionResult({
        event: p1Event(null),
        result: {
          action: 'updateUser',
          passwordVerified: true,
          user: {
            name: 'Jane Doe',
          },
        },
      })
    ).toMatchError(new RequestError({ code: 'session.identity_conflict', status: 409 }));
  });

  it('allows omitting the anchor identifier field', () => {
    expect(
      validatePostFirstFactorVerificationActionResult({
        event: p1Event(null),
        result: {
          action: 'createUser',
          passwordVerified: true,
          user: {
            name: 'Jane Doe',
          },
        },
      })
    ).toEqual({
      action: 'createUser',
      user: {
        name: 'Jane Doe',
      },
    });
  });

  it('rejects changing the anchor identifier value', () => {
    expect(() =>
      validatePostFirstFactorVerificationActionResult({
        event: p1Event(null),
        result: {
          action: 'createUser',
          passwordVerified: true,
          user: {
            primaryEmail: 'other@example.com',
          },
        },
      })
    ).toMatchError(
      new RequestError(
        { code: 'action.sign_in_identifier_changed', status: 422 },
        { identifierType: SignInIdentifier.Email }
      )
    );
  });

  it('allows the same email with different casing', () => {
    expect(
      validatePostFirstFactorVerificationActionResult({
        event: p1Event(null),
        result: {
          action: 'createUser',
          passwordVerified: true,
          user: {
            primaryEmail: 'Jane@Example.com',
            name: 'Jane Doe',
          },
        },
      })
    ).toEqual({
      action: 'createUser',
      user: {
        primaryEmail: 'Jane@Example.com',
        name: 'Jane Doe',
      },
    });
  });

  it('allows the same phone in a different format', () => {
    expect(
      validatePostFirstFactorVerificationActionResult({
        event: {
          user: null,
          identifier: {
            type: SignInIdentifier.Phone,
            value: '12025550123',
          },
        },
        result: {
          action: 'createUser',
          passwordVerified: true,
          user: {
            primaryPhone: '+1 (202) 555-0123',
            name: 'Jane Doe',
          },
        },
      })
    ).toEqual({
      action: 'createUser',
      user: {
        primaryPhone: '+1 (202) 555-0123',
        name: 'Jane Doe',
      },
    });
  });
});

describe('validatePostSignInActionResult', () => {
  it('reports an invalid user patch with the rejected field path', () => {
    expect(
      validateSignInResult({
        userId: actionUser.id,
        result: { action: 'updateUser', user: { id: 'not-allowed', scriptOnlyKey: 'value' } },
      })
    ).toEqual({
      error: new RequestError({ code: 'session.verification_failed', status: 400 }),
      rejection: {
        reason: 'invalid_user_patch',
        issues: [{ path: ['user'], code: 'unrecognized_keys', keys: ['id'] }],
      },
    });
  });

  it.each([undefined, null, {}, { action: 'updateUser' }])(
    'returns continue for no-op result %#',
    (result) => {
      expect(
        validatePostSignInActionResult({
          userId: actionUser.id,
          result,
        })
      ).toEqual(continueResult);
    }
  );

  // End-to-end guard on the shape validation actually receives: a script result is rebuilt by the
  // structured-clone round trip across the thread boundary, so what reaches the validator is a
  // plain object it never saw the script construct. An empty one must still read as a no-op.
  it('accepts an empty plain object returned across the worker thread boundary as a no-op', async () => {
    const runner = new WorkerThreadScriptRunner();

    try {
      const result = await runner.run({
        script: 'const runAction = () => ({})',
        entry: 'runAction',
        payload: {},
        limits: { wallClockMs: 5000, memoryMb: 64 },
        egress: { mode: 'allowAll' },
      });

      expect(result).toEqual({ ok: true, value: {} });
      expect(
        validatePostSignInActionResult({
          userId: actionUser.id,
          result: result.ok ? result.value : undefined,
        })
      ).toEqual(continueResult);
    } finally {
      await runner.dispose();
    }
  }, 10_000);

  it('accepts updateUser with a sanitized provisioning profile', () => {
    expect(
      validatePostSignInActionResult({
        userId: actionUser.id,
        result: {
          action: 'updateUser',
          user: {
            name: 'Jane Doe',
            profile: {
              givenName: 'Jane',
              familyName: 'Doe',
              ignored: 'not persisted',
            },
            customData: {
              plan: 'pro',
            },
          },
        },
      })
    ).toEqual({
      action: 'updateUser',
      userId: actionUser.id,
      user: {
        name: 'Jane Doe',
        profile: {
          givenName: 'Jane',
          familyName: 'Doe',
        },
        customData: {
          plan: 'pro',
        },
      },
    });
  });

  it('ignores MFA factors in a PostSignIn result', () => {
    expect(
      validatePostSignInActionResult({
        userId: actionUser.id,
        result: {
          action: 'updateUser',
          user: {
            name: 'Jane Doe',
          },
          mfaVerifications: [
            {
              type: MfaFactor.TOTP,
              secret: totpSecret,
            },
          ],
        },
      })
    ).toEqual({
      action: 'updateUser',
      userId: actionUser.id,
      user: {
        name: 'Jane Doe',
      },
    });
  });

  it.each([
    [],
    { action: 'createUser' },
    { action: 'createUser', user: { name: 'Jane Doe' } },
    { action: 'rejectInvalidCredentials' },
    { action: 'rejectInvalidCredentials', user: { name: 'Jane Doe' } },
    { action: 'denyAccess' },
    { action: 'denyAccess', user: { name: 'Jane Doe' } },
    { action: 'continue' },
    { action: 'continue', user: { name: 'Jane Doe' } },
    new Date(),
    new Map(),
    new (class {
      isInvalidResult() {
        return true;
      }
    })(),
    { ignored: true },
    { user: { name: 'Jane Doe' } },
    { action: 'updateUser', user: null },
    { action: 'updateUser', user: { id: 'not-allowed' } },
  ])('throws verification failure for invalid result %#', (result) => {
    expect(validateSignInResult({ userId: actionUser.id, result })).toMatchObject({
      rejection: { reason: expect.stringMatching(/^invalid_(result|user_patch)$/) as string },
    });
    expect(() =>
      validatePostSignInActionResult({
        userId: actionUser.id,
        result,
      })
    ).toMatchError(new RequestError({ code: 'session.verification_failed', status: 400 }));
  });
});
describe('validatePreRegisterActionResult', () => {
  it.each([undefined, null, {}, { action: 'allow' }])('continues for %p', (result) => {
    expect(validatePreRegisterActionResult(result)).toEqual({ result: { action: 'continue' } });
  });

  it('denies with the script message', () => {
    expect(
      validatePreRegisterActionResult({ action: 'deny', message: 'Use a work email.' })
    ).toEqual({ result: { action: 'deny', message: 'Use a work email.' } });
    expect(validatePreRegisterActionResult({ action: 'deny', message: '' })).toEqual({
      result: { action: 'deny' },
    });
  });

  it.each([
    { action: 'updateUser', user: {} },
    { action: 'deny', message: 'x'.repeat(257) },
    { action: 'allow', user: { name: 'Jane' } },
    'deny',
  ])('rejects the invalid result %p with action.general', (result) => {
    const validation = validatePreRegisterActionResult(result);

    expect(validation).toMatchObject({
      error: { code: 'action.general', status: 422 },
      rejection: { reason: 'invalid_result' },
    });
  });
});
/* eslint-enable max-lines */
