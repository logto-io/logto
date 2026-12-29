import { ConnectorType, TemplateType } from '@logto/connector-kit';
import { type Passcode, type TestIdentifiersConfig } from '@logto/schemas';

import { mockConnector, mockMetadata, mockSignInExperience } from '#src/__mocks__/index.js';
import { EnvSet } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import { MockQueries } from '#src/test-utils/tenant.js';

import { createPasscodeLibrary } from './passcode.js';

const { jest } = import.meta;

const phone = '16502530000';
const email = 'reviewer@example.com';
// A generated code never contains a letter, so a random code cannot match by accident.
const fixedCode = 'fixed0';

const passcodeQueries = {
  findUnconsumedPasscodesByJtiAndType: jest.fn().mockResolvedValue([]),
  findUnconsumedPasscodeByJtiAndType: jest.fn(),
  insertPasscode: jest.fn(
    async (data): Promise<Passcode> => ({
      phone: null,
      email: null,
      consumed: false,
      tryCount: 0,
      ...data,
      createdAt: Date.now(),
      connectorId: null,
      verificationReference: null,
    })
  ),
  consumePasscode: jest.fn().mockResolvedValue({}),
  increasePasscodeTryCount: jest.fn().mockResolvedValue({}),
  clearPasscodeCode: jest.fn(),
};

const getTestIdentifiersConfig = jest.fn(
  async (): Promise<TestIdentifiersConfig> => ({ identifiers: [] })
);
const getMessageConnector = jest.fn();
const getLogtoConnectors = jest.fn();

const { createPasscode, sendPasscode, verifyPasscode } = createPasscodeLibrary(
  new MockQueries({
    passcodes: passcodeQueries,
    logtoConfigs: { getTestIdentifiersConfig },
    signInExperiences: {
      findDefaultSignInExperience: jest.fn().mockResolvedValue(mockSignInExperience),
    },
  }),
  // @ts-expect-error Only connector lookups are required in these tests.
  { getMessageConnector, getLogtoConnectors }
);

const sendMessage = jest.fn();
const managedSend = jest.fn().mockResolvedValue({ reference: 'reference' });
const baseConnector = { type: ConnectorType.Sms, metadata: mockMetadata, dbEntry: mockConnector };
const smsConnector = { ...baseConnector, sendMessage };
const managedConnector = {
  ...baseConnector,
  managedVerification: {
    limits: { expirationDuration: 60, maxRetryAttempts: 4 },
    send: managedSend,
    check: jest.fn(),
  },
};

const { isDevFeaturesEnabled } = EnvSet.values;

beforeEach(() => {
  Reflect.set(EnvSet.values, 'isDevFeaturesEnabled', true);
  getTestIdentifiersConfig.mockResolvedValue({
    identifiers: [
      { phone, code: fixedCode },
      { email, code: fixedCode, expiresAt: Date.now() + 60_000 },
    ],
  });
  getMessageConnector.mockResolvedValue(smsConnector);
  getLogtoConnectors.mockResolvedValue([smsConnector]);
});

afterEach(() => {
  Reflect.set(EnvSet.values, 'isDevFeaturesEnabled', isDevFeaturesEnabled);
  jest.clearAllMocks();
});

describe('createPasscode with test identifiers', () => {
  it.each([{ phone }, { email }, { email: 'Reviewer@Example.com' }])(
    'uses the fixed code for %p',
    async (payload) => {
      const { code } = await createPasscode('jti', TemplateType.SignIn, payload);
      expect(code).toBe(fixedCode);
    }
  );

  it.each([{ phone: '16502530001' }, { email: 'reviewer+1@example.com' }])(
    'uses a random code for %p',
    async (payload) => {
      const { code } = await createPasscode('jti', TemplateType.SignIn, payload);
      expect(code).toMatch(/^\d{6}$/);
    }
  );

  it('uses a random code when the test identifier is expired', async () => {
    getTestIdentifiersConfig.mockResolvedValue({
      identifiers: [{ phone, code: fixedCode, expiresAt: Date.now() - 1 }],
    });
    const { code } = await createPasscode('jti', TemplateType.SignIn, { phone });
    expect(code).toMatch(/^\d{6}$/);
  });

  it.each([TemplateType.SignIn, TemplateType.Register, TemplateType.ForgotPassword])(
    'uses the fixed code for %s',
    async (type) => {
      const { code } = await createPasscode('jti', type, { phone });
      expect(code).toBe(fixedCode);
    }
  );

  it.each([
    TemplateType.MfaVerification,
    TemplateType.BindMfa,
    TemplateType.UserPermissionValidation,
    TemplateType.BindNewIdentifier,
    TemplateType.Generic,
  ])('uses a random code for %s', async (type) => {
    const { code } = await createPasscode('jti', type, { phone });
    expect(code).toMatch(/^\d{6}$/);
  });

  it('uses a random code when dev features are disabled', async () => {
    Reflect.set(EnvSet.values, 'isDevFeaturesEnabled', false);
    const { code } = await createPasscode('jti', TemplateType.SignIn, { phone });
    expect(code).toMatch(/^\d{6}$/);
  });

  it('still stores no code when the code is skipped', async () => {
    const { code } = await createPasscode(
      'jti',
      TemplateType.SignIn,
      { phone },
      { skipCode: true }
    );
    expect(code).toBeNull();
  });
});

describe('sendPasscode with test identifiers', () => {
  it.each([smsConnector, managedConnector])('does not send a message', async (connector) => {
    getMessageConnector.mockResolvedValue(connector);
    const passcode = await createPasscode('jti', TemplateType.SignIn, { phone });

    await expect(sendPasscode(passcode)).resolves.toMatchObject({ isTestIdentifier: true });
    expect(sendMessage).not.toHaveBeenCalled();
    expect(managedSend).not.toHaveBeenCalled();
    expect(passcodeQueries.clearPasscodeCode).not.toHaveBeenCalled();
  });

  it('does not send the fixed code when the test identifier is removed after creation', async () => {
    const passcode = await createPasscode('jti', TemplateType.SignIn, { phone });
    getTestIdentifiersConfig.mockResolvedValue({ identifiers: [] });

    await expect(sendPasscode(passcode)).resolves.toMatchObject({ isTestIdentifier: true });
    expect(sendMessage).not.toHaveBeenCalled();
    expect(getTestIdentifiersConfig).toHaveBeenCalledTimes(1);
  });

  it.each([
    { type: TemplateType.SignIn, recipient: '16502530001' },
    { type: TemplateType.MfaVerification, recipient: phone },
  ])('sends a message for $type to $recipient', async ({ type, recipient }) => {
    const passcode = await createPasscode('jti', type, { phone: recipient });

    await expect(sendPasscode(passcode)).resolves.toMatchObject({ isTestIdentifier: false });
    expect(sendMessage).toHaveBeenCalledTimes(1);
  });
});

describe('verifyPasscode with test identifiers', () => {
  it('checks the fixed code locally when the connector is managed', async () => {
    getLogtoConnectors.mockResolvedValue([managedConnector]);
    const passcode = await createPasscode('jti', TemplateType.SignIn, { phone });
    passcodeQueries.findUnconsumedPasscodeByJtiAndType.mockResolvedValue(passcode);

    await expect(
      verifyPasscode('jti', TemplateType.SignIn, 'wrong0', { phone })
    ).rejects.toMatchError(new RequestError('verification_code.code_mismatch'));
    await expect(
      verifyPasscode('jti', TemplateType.SignIn, fixedCode, { phone })
    ).resolves.not.toThrow();
    expect(managedConnector.managedVerification.check).not.toHaveBeenCalled();
  });
});
