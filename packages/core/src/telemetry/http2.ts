import type http from 'node:http';
import type http2 from 'node:http2';

import { SpanKind, SpanStatusCode, context, trace, type Tracer } from '@opentelemetry/api';

type Request = http2.Http2ServerRequest | http.IncomingMessage;
type Response = http2.Http2ServerResponse | http.ServerResponse;

type Http2RequestListener = (request: Request, response: Response) => void;

type ServerEndpoint = { address: string; port?: number };

const getServerEndpoint = (request: Request): ServerEndpoint | undefined => {
  const { host } = request.headers;
  const authority =
    typeof host === 'string' ? host : 'authority' in request ? request.authority : undefined;

  if (!authority) {
    return;
  }

  try {
    // Split the host from the port so `server.address` stays low-cardinality.
    const url = new URL(`http://${authority}`);

    return {
      address: url.hostname,
      ...(url.port === '' ? {} : { port: Number(url.port) }),
    };
  } catch {
    return { address: authority };
  }
};

/**
 * Adds a minimal HTTP server span to requests served by the built-in HTTPS server.
 *
 * `@opentelemetry/instrumentation-http` only patches the `http` and `https` modules. Logto's
 * built-in HTTPS server is created with `http2.createSecureServer()` (HTTP/2 with HTTP/1.1
 * fallback), so those requests would otherwise have no server span for the tracing annotations
 * to work with.
 *
 * The span is created before Koa runs and ends when the response closes, so it stays the active
 * span for the whole request. Only non-PII attributes are recorded, matching the policy used for
 * the instrumented HTTP spans.
 */
export const withHttp2ServerSpans = (
  requestListener: Http2RequestListener,
  tracer: Tracer = trace.getTracer('logto-core')
): Http2RequestListener => {
  return (request, response) => {
    const method = request.method ?? 'GET';
    const endpoint = getServerEndpoint(request);

    const span = tracer.startSpan(method, {
      kind: SpanKind.SERVER,
      attributes: {
        'http.request.method': method,
        'url.scheme': 'https',
        'network.protocol.version': request.httpVersion,
        ...(endpoint === undefined ? {} : { 'server.address': endpoint.address }),
        ...(endpoint?.port === undefined ? {} : { 'server.port': endpoint.port }),
      },
    });

    response.once('close', () => {
      span.setAttribute('http.response.status_code', response.statusCode);

      if (response.statusCode >= 500) {
        span.setStatus({ code: SpanStatusCode.ERROR });
      }

      span.end();
    });

    context.with(trace.setSpan(context.active(), span), () => {
      requestListener(request, response);
    });
  };
};
