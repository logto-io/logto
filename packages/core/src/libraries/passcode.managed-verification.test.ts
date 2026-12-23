import { defaultConnectorMethods } from '@logto/cli/lib/connector/index.js';
import {
  ConnectorError,
  ConnectorErrorCodes,
  ConnectorType,
  TemplateType,
} from '@logto/connector-kit';
import { type Passcode } from '@logto/schemas';

import { mockConnector, mockMetadata, mockSignInExperience } from '#src/__mocks__/index.js';
import { EnvSet } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import { MockQueries } from '#src/test-utils/tenant.js';

import { createPasscodeLibrary, managedVerificationCheckTimeout } from './passcode.js';

const { jest } = import.meta;

const passcodeQueries = {
  findUnconsumedPasscodesByJtiAndType: jest.fn(),
  findUnconsumedPasscodeByJtiAndType: jest.fn(),
  findUnconsumedPasscodeByIdentifierAndType: jest.fn(),
  findUnconsumedPasscodesByIdentifierAndType: jest.fn(),
  deletePasscodesByIds: jest.fn(),
  insertPasscode: jest.fn(),
  consumePasscode: jest.fn(),
  increasePasscodeTryCount: jest.fn(),
  clearPasscodeCode: jest.fn(),
  setPasscodeVerificationReference: jest.fn(),
};
const {
  findUnconsumedPasscodeByJtiAndType,
  consumePasscode,
  increasePasscodeTryCount,
  clearPasscodeCode,
  setPasscodeVerificationReference,
} = passcodeQueries;

const getMessageConnector = jest.fn();
const getLogtoConnectors = jest.fn();

const { sendPasscode, verifyPasscode } = createPasscodeLibrary(
  new MockQueries({
    passcodes: passcodeQueries,
    signInExperiences: {
      findDefaultSignInExperience: jest.fn().mockResolvedValue(mockSignInExperience),
    },
  }),
  // @ts-expect-error Only connector lookups are required in these tests.
  { getMessageConnector, getLogtoConnectors }
);

const phone = '12345678901';
const code = '123456';

const createManagedConnector = (id: string) => ({
  ...defaultConnectorMethods,
  type: ConnectorType.Sms,
  metadata: mockMetadata,
  dbEntry: { ...mockConnector, id },
  managedVerification: {
    limits: { expirationDuration: 60, maxRetryAttempts: 4 },
    send: jest.fn().mockResolvedValue({ reference: 'new_reference' }),
    check: jest.fn().mockResolvedValue('approved'),
  },
});

const passcode: Passcode = {
  tenantId: 'fake_tenant',
  id: 'passcode_id',
  interactionJti: 'jti',
  phone,
  email: null,
  type: TemplateType.SignIn,
  code: null,
  consumed: false,
  tryCount: 0,
  createdAt: Date.now(),
  connectorId: 'original',
  verificationReference: 'reference',
};

const verify = async () => verifyPasscode('jti', TemplateType.SignIn, code, { phone });

const { isDevFeaturesEnabled } = EnvSet.values;

beforeEach(() => {
  Reflect.set(EnvSet.values, 'isDevFeaturesEnabled', true);
  findUnconsumedPasscodeByJtiAndType.mockResolvedValue({ ...passcode, createdAt: Date.now() });
  increasePasscodeTryCount.mockResolvedValue(passcode);
  consumePasscode.mockResolvedValue(passcode);
});

afterEach(() => {
  Reflect.set(EnvSet.values, 'isDevFeaturesEnabled', isDevFeaturesEnabled);
  jest.clearAllMocks();
});

describe('sendPasscode with a managed connector', () => {
  const localPasscode: Passcode = {
    ...passcode,
    code: '654321',
    connectorId: null,
    verificationReference: null,
  };

  it('sends without a code and stores the connector and the reference', async () => {
    const connector = createManagedConnector('enabled');
    connector.managedVerification.send.mockImplementationOnce(async () => {
      expect(clearPasscodeCode).toHaveBeenCalledWith(passcode.id);

      return { reference: 'new_reference' };
    });
    getMessageConnector.mockResolvedValueOnce(connector);

    await sendPasscode(localPasscode, { locale: 'en', ip: '192.168.1.1' });

    expect(clearPasscodeCode).toHaveBeenCalledWith(passcode.id);
    expect(connector.managedVerification.send).toHaveBeenCalledWith({
      to: phone,
      type: TemplateType.SignIn,
      payload: { locale: 'en' },
      ip: '192.168.1.1',
    });
    expect(setPasscodeVerificationReference).toHaveBeenCalledWith(
      passcode.id,
      'enabled',
      'new_reference'
    );
  });

  it('leaves the code cleared when the send fails', async () => {
    const connector = createManagedConnector('enabled');
    connector.managedVerification.send.mockRejectedValueOnce(new Error('outage'));
    getMessageConnector.mockResolvedValueOnce(connector);

    await expect(sendPasscode(localPasscode)).rejects.toThrow('outage');
    expect(clearPasscodeCode).toHaveBeenCalledWith(passcode.id);
    expect(setPasscodeVerificationReference).not.toHaveBeenCalled();
  });

  it('does not send when dev features are disabled', async () => {
    Reflect.set(EnvSet.values, 'isDevFeaturesEnabled', false);
    const connector = createManagedConnector('enabled');
    getMessageConnector.mockResolvedValueOnce(connector);

    await expect(sendPasscode(localPasscode)).rejects.toMatchError(
      new ConnectorError(ConnectorErrorCodes.NotImplemented)
    );
    expect(connector.managedVerification.send).not.toHaveBeenCalled();
  });
});

describe('verifyPasscode with a verification reference', () => {
  it('checks with the connector that sent the code after the tenant enables another one', async () => {
    const original = createManagedConnector('original');
    const enabled = createManagedConnector('enabled');
    getMessageConnector.mockResolvedValue(enabled);
    getLogtoConnectors.mockResolvedValueOnce([enabled, original]);

    await expect(verify()).resolves.toBeUndefined();

    expect(original.managedVerification.check).toHaveBeenCalledWith({
      to: phone,
      code,
      reference: 'reference',
    });
    expect(enabled.managedVerification.check).not.toHaveBeenCalled();
    expect(increasePasscodeTryCount).toHaveBeenCalledWith(passcode.id, 4);
    expect(consumePasscode).toHaveBeenCalledWith(passcode.id);
  });

  it.each(['incorrect', 'expired', 'attempts_exceeded'])(
    'returns code_mismatch when the connector returns %s',
    async (result) => {
      const connector = createManagedConnector('original');
      connector.managedVerification.check.mockResolvedValueOnce(result);
      getLogtoConnectors.mockResolvedValueOnce([connector]);

      await expect(verify()).rejects.toMatchError(
        new RequestError('verification_code.code_mismatch')
      );
      expect(consumePasscode).not.toHaveBeenCalled();
    }
  );

  it("applies the connector's expiration instead of the tenant's", async () => {
    const connector = createManagedConnector('original');
    getLogtoConnectors.mockResolvedValueOnce([connector]);
    findUnconsumedPasscodeByJtiAndType.mockResolvedValue({
      ...passcode,
      createdAt: Date.now() - 61 * 1000,
    });

    await expect(verify()).rejects.toMatchError(new RequestError('verification_code.expired'));
    expect(connector.managedVerification.check).not.toHaveBeenCalled();
  });

  it('returns not_found when the connector no longer exists', async () => {
    getLogtoConnectors.mockResolvedValueOnce([createManagedConnector('enabled')]);

    await expect(verify()).rejects.toMatchError(new RequestError('verification_code.not_found'));
    expect(consumePasscode).not.toHaveBeenCalled();
  });

  describe('when the outcome is unknown', () => {
    const outage = new RequestError({
      code: 'verification_code.provider_unavailable',
      status: 502,
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('uses an attempt and keeps the passcode when the check throws', async () => {
      const connector = createManagedConnector('original');
      connector.managedVerification.check.mockRejectedValueOnce(new Error('fetch failed'));
      getLogtoConnectors.mockResolvedValueOnce([connector]);

      await expect(verify()).rejects.toMatchError(outage);
      expect(increasePasscodeTryCount).toHaveBeenCalledTimes(1);
      expect(consumePasscode).not.toHaveBeenCalled();
    });

    it('stops waiting for a check that does not settle', async () => {
      jest.useFakeTimers();
      const connector = createManagedConnector('original');
      connector.managedVerification.check.mockImplementationOnce(async () => {
        // Let the caller start its timer first.
        await Promise.resolve();
        jest.advanceTimersByTime(managedVerificationCheckTimeout);

        return new Promise(jest.fn());
      });
      getLogtoConnectors.mockResolvedValueOnce([connector]);

      await expect(verify()).rejects.toMatchError(outage);
      expect(consumePasscode).not.toHaveBeenCalled();
    });
  });
});

describe('verifyPasscode without a verification reference', () => {
  const localPasscode: Passcode = {
    ...passcode,
    code,
    connectorId: null,
    verificationReference: null,
  };
  const tenantMaxRetryAttempts = 10;

  beforeEach(() => {
    findUnconsumedPasscodeByJtiAndType.mockResolvedValue({
      ...localPasscode,
      createdAt: Date.now(),
    });
  });

  it('applies the limits of the enabled managed SMS connector', async () => {
    getLogtoConnectors.mockResolvedValueOnce([createManagedConnector('enabled')]);
    await verify();
    expect(increasePasscodeTryCount).toHaveBeenCalledWith(passcode.id, 4);
  });

  it.each([
    ['there is no SMS connector', []],
    [
      'the SMS connector is not managed',
      [{ ...defaultConnectorMethods, type: ConnectorType.Sms, dbEntry: mockConnector }],
    ],
  ])("applies the tenant's limits when %s", async (_, connectors) => {
    getLogtoConnectors.mockResolvedValueOnce(connectors);
    await verify();
    expect(increasePasscodeTryCount).toHaveBeenCalledWith(passcode.id, tenantMaxRetryAttempts);
  });

  it("applies the tenant's limits to email passcodes", async () => {
    const email = 'foo@example.com';
    getLogtoConnectors.mockResolvedValue([createManagedConnector('enabled')]);
    findUnconsumedPasscodeByJtiAndType.mockResolvedValue({
      ...localPasscode,
      phone: null,
      email,
      createdAt: Date.now(),
    });

    await verifyPasscode('jti', TemplateType.SignIn, code, { email });
    expect(increasePasscodeTryCount).toHaveBeenCalledWith(passcode.id, tenantMaxRetryAttempts);
  });

  it('does not look up connectors when dev features are disabled', async () => {
    Reflect.set(EnvSet.values, 'isDevFeaturesEnabled', false);
    await verify();
    expect(getLogtoConnectors).not.toHaveBeenCalled();
    expect(increasePasscodeTryCount).toHaveBeenCalledWith(passcode.id, tenantMaxRetryAttempts);
  });
});
