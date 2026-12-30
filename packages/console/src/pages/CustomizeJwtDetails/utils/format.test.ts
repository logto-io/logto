import { LogtoJwtTokenKeyType } from '@logto/schemas';

import { Action } from '../../CustomizeJwt/utils/type';

import { formatFormDataToRequestData, formatResponseDataToFormData } from './format';

jest.mock('./config', () => ({
  defaultAccessTokenJwtCustomizerCode: 'default-access-script',
  defaultAccessTokenPayload: { sub: 'user-id' },
  defaultClientCredentialsJwtCustomizerCode: 'default-client-credentials-script',
  defaultClientCredentialsPayload: { client_id: 'client-id' },
  defaultM2mTokenContextData: { application: { id: 'app-id' } },
  defaultUserTokenContextData: { user: { id: 'user-id' } },
}));

describe('formatResponseDataToFormData', () => {
  it('defaults blockIssuanceOnError to true for a new script', () => {
    const result = formatResponseDataToFormData(LogtoJwtTokenKeyType.AccessToken, Action.Create);

    expect(result.blockIssuanceOnError).toBe(true);
  });

  it('defaults blockIssuanceOnError to false when editing an existing access token script without the field', () => {
    const result = formatResponseDataToFormData(LogtoJwtTokenKeyType.AccessToken, Action.Edit, {
      script: 'return token;',
    });

    expect(result.blockIssuanceOnError).toBe(false);
  });

  it('preserves the backend blockIssuanceOnError value in create mode', () => {
    const result = formatResponseDataToFormData(
      LogtoJwtTokenKeyType.ClientCredentials,
      Action.Create,
      {
        script: 'return token;',
        blockIssuanceOnError: false,
      }
    );

    expect(result.blockIssuanceOnError).toBe(false);
  });

  it('preserves the backend blockIssuanceOnError value in edit mode', () => {
    const result = formatResponseDataToFormData(
      LogtoJwtTokenKeyType.ClientCredentials,
      Action.Edit,
      {
        script: 'return token;',
        blockIssuanceOnError: true,
      }
    );

    expect(result.blockIssuanceOnError).toBe(true);
  });
});

describe('formatFormDataToRequestData', () => {
  it('trims environment variable keys when submitting', () => {
    const payload = formatFormDataToRequestData({
      tokenType: LogtoJwtTokenKeyType.AccessToken,
      script: 'return token;',
      blockIssuanceOnError: true,
      environmentVariables: [{ key: ' API_KEY ', value: 'secret' }],
      testSample: {
        tokenSample: undefined,
        contextSample: undefined,
      },
    });

    expect(payload.environmentVariables).toEqual({ API_KEY: 'secret' });
  });

  it.each([true, false])('submits blockIssuanceOnError as %s', (blockIssuanceOnError) => {
    const payload = formatFormDataToRequestData({
      tokenType: LogtoJwtTokenKeyType.AccessToken,
      script: 'return token;',
      blockIssuanceOnError,
      testSample: {},
    });

    expect(payload.blockIssuanceOnError).toBe(blockIssuanceOnError);
  });
});
