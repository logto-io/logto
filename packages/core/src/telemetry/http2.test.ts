import type http from 'node:http';

import { SpanKind, SpanStatusCode, type Span, type Tracer } from '@opentelemetry/api';

import { withHttp2ServerSpans } from './http2.js';

const { jest } = import.meta;

type FakeSpan = {
  setAttribute: jest.Mock;
  setStatus: jest.Mock;
  end: jest.Mock;
};

const createFakeSpan = (): FakeSpan => ({
  setAttribute: jest.fn(),
  setStatus: jest.fn(),
  end: jest.fn(),
});

const createTracer = (span: FakeSpan) => {
  const startSpan = jest.fn(() => span as unknown as Span);

  return { tracer: { startSpan } as unknown as Tracer, startSpan };
};

const createRequest = (host = 'logto.example.com') =>
  ({
    method: 'GET',
    httpVersion: '2.0',
    headers: { host },
  }) as unknown as http.IncomingMessage;

const createResponse = (statusCode: number) => {
  const listeners = new Map<string, () => void>();

  return {
    response: {
      statusCode,
      once: (event: string, listener: () => void) => {
        listeners.set(event, listener);
      },
    } as unknown as http.ServerResponse,
    close: () => {
      listeners.get('close')?.();
    },
  };
};

describe('withHttp2ServerSpans()', () => {
  it('starts a server span with non-PII attributes before the request runs', () => {
    const fakeSpan = createFakeSpan();
    const { tracer, startSpan } = createTracer(fakeSpan);
    const listener = jest.fn();
    const { response } = createResponse(200);

    withHttp2ServerSpans(listener, tracer)(createRequest(), response);

    expect(listener).toHaveBeenCalled();
    expect(startSpan).toHaveBeenCalledWith('GET', {
      kind: SpanKind.SERVER,
      attributes: {
        'http.request.method': 'GET',
        'url.scheme': 'https',
        'network.protocol.version': '2.0',
        'server.address': 'logto.example.com',
      },
    });
  });

  it('splits the port from the host so server.address stays low-cardinality', () => {
    const fakeSpan = createFakeSpan();
    const { tracer, startSpan } = createTracer(fakeSpan);
    const { response } = createResponse(200);

    withHttp2ServerSpans(jest.fn(), tracer)(createRequest('logto.example.com:8443'), response);

    expect(startSpan).toHaveBeenCalledWith('GET', {
      kind: SpanKind.SERVER,
      attributes: {
        'http.request.method': 'GET',
        'url.scheme': 'https',
        'network.protocol.version': '2.0',
        'server.address': 'logto.example.com',
        'server.port': 8443,
      },
    });
  });

  it('records the status code and ends the span when the response closes', () => {
    const fakeSpan = createFakeSpan();
    const { tracer } = createTracer(fakeSpan);
    const { response, close } = createResponse(200);

    withHttp2ServerSpans(jest.fn(), tracer)(createRequest(), response);
    close();

    expect(fakeSpan.setAttribute).toHaveBeenCalledWith('http.response.status_code', 200);
    expect(fakeSpan.end).toHaveBeenCalledTimes(1);
  });

  it('marks 5xx responses as errors', () => {
    const fakeSpan = createFakeSpan();
    const { tracer } = createTracer(fakeSpan);
    const { response, close } = createResponse(503);

    withHttp2ServerSpans(jest.fn(), tracer)(createRequest(), response);
    close();

    expect(fakeSpan.setStatus).toHaveBeenCalledWith({ code: SpanStatusCode.ERROR });
  });

  it('does not mark 4xx responses as errors', () => {
    const fakeSpan = createFakeSpan();
    const { tracer } = createTracer(fakeSpan);
    const { response, close } = createResponse(401);

    withHttp2ServerSpans(jest.fn(), tracer)(createRequest(), response);
    close();

    expect(fakeSpan.setStatus).not.toHaveBeenCalled();
  });
});
