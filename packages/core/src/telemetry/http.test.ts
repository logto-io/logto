import { type Span } from '@opentelemetry/api';

import { removePiiAttributes } from './http.js';

const buildSpan = (attributes: Record<string, unknown>) => ({ attributes }) as unknown as Span;

const getAttributes = (span: Span) =>
  (span as unknown as { attributes: Record<string, unknown> }).attributes;

describe('removePiiAttributes()', () => {
  it('removes PII attributes and keeps the remaining semantic attributes', () => {
    const span = buildSpan({
      'url.path': '/api/users/user123',
      'url.query': 'code=secret&state=state',
      'client.address': '203.0.113.10',
      'network.peer.address': '203.0.113.10',
      'network.peer.port': 51_234,
      'http.request.method': 'GET',
      'http.route': '/api/users/:userId',
      'http.response.status_code': 200,
      'logto.request_id': 'request-id',
      'logto.tenant_id': 'default',
    });

    removePiiAttributes(span);

    expect(getAttributes(span)).toEqual({
      'http.request.method': 'GET',
      'http.route': '/api/users/:userId',
      'http.response.status_code': 200,
      'logto.request_id': 'request-id',
      'logto.tenant_id': 'default',
    });
  });

  it('strips the query string from an outgoing url.full while keeping the destination', () => {
    const span = buildSpan({
      'url.full': 'https://example.com/hooks/callback?token=secret',
      'http.request.method': 'POST',
    });

    removePiiAttributes(span);

    expect(getAttributes(span)).toEqual({
      'url.full': 'https://example.com/hooks/callback',
      'http.request.method': 'POST',
    });
  });

  it('does not throw when the span has no attribute map', () => {
    expect(() => {
      removePiiAttributes({} as unknown as Span);
    }).not.toThrow();
  });
});
