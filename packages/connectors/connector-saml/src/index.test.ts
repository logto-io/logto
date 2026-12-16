import createConnector, { validateSamlAssertion } from './index.js';
import { mockAttributes, mockedConfig, mockSamlResponse } from './mock.js';

const getConfig = vi.fn().mockResolvedValue(mockedConfig);

const setSession = vi.fn();
const getSession = vi.fn();

const connector = await createConnector({ getConfig });

describe('getAuthorizationUri', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should get a valid uri and save required information to storage', async () => {
    await connector.getAuthorizationUri(
      {
        state: 'some_state',
        redirectUri: 'http://localhost:3000/callback',
        connectorId: 'connector_id',
        connectorFactoryId: 'saml',
        jti: 'jti',
        headers: {},
      },
      setSession
    );
    expect(setSession).toHaveBeenCalledWith({
      state: 'some_state',
      redirectUri: 'http://localhost:3000/callback',
      connectorId: 'connector_id',
      connectorFactoryId: 'saml',
      jti: 'jti',
    });
  });
});

describe('validateSamlAssertion', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('Should return right redirectUri', async () => {
    vi.useFakeTimers().setSystemTime(new Date('2023-01-18T14:55:45.406Z'));
    getSession.mockResolvedValue({
      connectorFactoryId: 'saml',
      state: 'some_state',
      redirectUri: 'http://localhost:3000/callback',
    });
    const redirectUri = await validateSamlAssertion(getConfig)(
      {
        body: {
          SAMLResponse: mockSamlResponse,
          RelayState: 'jti',
        },
      },
      getSession,
      setSession
    );
    expect(setSession).toHaveBeenCalledWith(expect.anything());
    expect(redirectUri).toEqual('http://localhost:3000/callback?state=some_state');
    vi.useRealTimers();
  });
});

describe('getUserInfo', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('get right profile', async () => {
    getSession.mockResolvedValue({ extractedRawProfile: mockAttributes });
    const userInfo = await connector.getUserInfo(undefined, getSession);
    expect(userInfo).toEqual({
      avatar: 'https://logto.io/logo.4667af9d.svg',
      email: 'test@logto.io',
      id: 'google-oauth2|u98ewdsah9annkjsn',
      name: 'saml test',
    });
  });

  it.each([
    { id: 'id', expected: ['first', 'second'] },
    { id: 'employeeId', expected: ['stable', 'stable'] },
  ])('uses the mapped $id across changing NameIDs', async ({ id, expected }) => {
    const connector = await createConnector({
      getConfig: async () => ({ ...mockedConfig, disableEmailSync: true, profileMap: { id } }),
    });
    const users = await Promise.all(
      ['first', 'second'].map(async (nameId) =>
        connector.getUserInfo(undefined, async () => ({
          extractedRawProfile: { id: nameId, employeeId: 'stable', email: 'user@example.com' },
        }))
      )
    );

    expect(users.map((user) => user.id)).toEqual(expected);
    for (const user of users) {
      expect(user).not.toHaveProperty('email');
    }
  });

  it('should not return the email when email sync is disabled', async () => {
    getSession.mockResolvedValue({ extractedRawProfile: mockAttributes });
    const connector = await createConnector({
      getConfig: vi.fn().mockResolvedValue({ ...mockedConfig, disableEmailSync: true }),
    });
    const userInfo = await connector.getUserInfo(undefined, getSession);
    expect(userInfo).toStrictEqual({
      avatar: 'https://logto.io/logo.4667af9d.svg',
      id: 'google-oauth2|u98ewdsah9annkjsn',
      name: 'saml test',
    });
  });
});
