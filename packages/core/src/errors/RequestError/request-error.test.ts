import type { LogtoErrorI18nKey } from '@logto/phrases';

import initI18n from '#src/i18n/init.js';
import { i18next } from '#src/utils/i18n.js';

import RequestError, { RateLimitRequestError } from './index.js';

describe('RequestError', () => {
  beforeAll(async () => {
    await initI18n();
  });

  it('standard RequestError use LogtoErrorCode', () => {
    const errorCode = 'auth.unauthorized';
    const expectMessage = i18next.t<string, LogtoErrorI18nKey>(`errors:${errorCode}`);
    const data = { foo: 'foo' };

    const newRequestError = new RequestError(errorCode, data);

    expect(newRequestError.status).toEqual(400);
    expect(newRequestError.code).toEqual(errorCode);
    expect(newRequestError.expose).toEqual(true);
    expect(newRequestError.message).toEqual(expectMessage);
    expect(newRequestError.toBody(i18next)).toEqual({
      code: errorCode,
      data,
      message: expectMessage,
    });
  });

  it('standard RequestError use RequestErrorMetadata', () => {
    const errorCode = 'auth.unauthorized';
    const expectMessage = i18next.t<string, LogtoErrorI18nKey>(`errors:${errorCode}`);
    const data = { foo: 'foo' };

    const newRequestError = new RequestError(
      {
        code: errorCode,
        status: 500,
        expose: false,
      },
      data
    );

    expect(newRequestError.status).toEqual(500);
    expect(newRequestError.code).toEqual(errorCode);
    expect(newRequestError.expose).toEqual(false);
    expect(newRequestError.message).toEqual(expectMessage);
    expect(newRequestError.toBody(i18next)).toEqual({
      code: errorCode,
      data,
      message: expectMessage,
    });
  });

  it('RequestError with interpolation error message', () => {
    const errorCode = 'entity.create_failed';
    const entityName = 'mockEntity';
    const expectMessage = i18next.t<string, LogtoErrorI18nKey>(`errors:${errorCode}`, {
      name: entityName,
    });

    const newRequestError = new RequestError({
      code: errorCode,
      status: 500,
      expose: false,
      name: entityName,
    });

    expect(newRequestError.status).toEqual(500);
    expect(newRequestError.code).toEqual(errorCode);
    expect(newRequestError.expose).toEqual(false);
    expect(newRequestError.message).toEqual(expectMessage);
    expect(newRequestError.message).toContain('mockEntity');
  });

  it('RateLimitRequestError is a RequestError with status 429', () => {
    const error = new RateLimitRequestError('request.rate_limited');

    expect(error).toBeInstanceOf(RequestError);
    expect(error.status).toEqual(429);
    expect(error.code).toEqual('request.rate_limited');
    expect(error.retryAfter).toBeUndefined();
  });

  it('RateLimitRequestError carries a known retry delay', () => {
    const error = new RateLimitRequestError('request.message_rate_limited', 30);

    expect(error.status).toEqual(429);
    expect(error.retryAfter).toEqual(30);
  });
});
