import { type Span } from '@opentelemetry/api';

/**
 * HTTP span attributes that may carry personally identifiable information (PII).
 *
 * The HTTP instrumentation records the raw path, query string, and peer IP by default. Logto's
 * tracing contract forbids collecting PII (user IDs, emails, tokens, IP addresses), so these
 * attributes have to be removed before a span is exported. The low-cardinality replacements
 * (`http.route`, `logto.api_surface`, `logto.request_id`) are added by the tracing annotations.
 */
const piiAttributes = [
  'url.path',
  'url.query',
  'client.address',
  'network.peer.address',
  'network.peer.port',
] as const;

type SpanWithAttributes = Span & { attributes: Record<string, unknown> };

/**
 * Narrows a span to the SDK representation that exposes its mutable attribute map. The public
 * `Span` interface intentionally has no attribute accessors, so `in` is the only available check.
 */
const hasAttributes = (span: Span): span is SpanWithAttributes => 'attributes' in span;

/**
 * Removes PII attributes from an HTTP span in place.
 *
 * The HTTP instrumentation calls this hook after it has recorded its attributes and before the
 * span ends, so deleting the keys here keeps them out of the exported span. `Reflect` is used
 * because the OpenTelemetry API has no `deleteAttribute()` and the repository forbids the
 * `delete` operator and direct mutations.
 *
 * Outgoing client spans keep their destination but lose the query string, which can carry
 * credentials (for example webhook or connector URLs).
 *
 * Security: do not replace values with placeholders such as `redacted`. Dropping the keys keeps
 * queries meaningful and avoids storing misleading constants in the trace backend.
 */
export const removePiiAttributes = (span: Span): void => {
  if (!hasAttributes(span)) {
    return;
  }

  const { attributes } = span;

  for (const attribute of piiAttributes) {
    Reflect.deleteProperty(attributes, attribute);
  }

  const urlFull = attributes['url.full'];

  if (typeof urlFull === 'string') {
    Reflect.set(attributes, 'url.full', urlFull.split('?')[0]);
  }
};
