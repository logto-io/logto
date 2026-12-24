import { auditLogEventTitle } from './logs';

describe('audit log event titles', () => {
  it('exposes action event titles', () => {
    expect(auditLogEventTitle).toMatchObject({
      'Action.PostFirstFactorVerification': 'Execute post first-factor verification action',
      'Action.PostSignIn': 'Execute post sign-in action',
      'Action.PreRegister': 'Execute pre-register action',
    });
  });

  it('exposes provider token event titles', () => {
    expect(auditLogEventTitle).toMatchObject({
      'ProviderToken.Grant': 'Grant provider token access',
      'ProviderToken.Revoke': 'Revoke provider token access',
      'ProviderToken.Retrieve': 'Retrieve provider access token',
    });
  });

  it('exposes trusted-device event titles', () => {
    expect(auditLogEventTitle).toMatchObject({
      'TrustedDevice.Created': 'Create trusted device',
      'TrustedDevice.Used': 'Use trusted device',
    });
  });
});
