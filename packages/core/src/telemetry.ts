import { isMainThread } from 'node:worker_threads';

import { type TelemetryConfig, loadDotEnv, resolveTelemetryConfig } from './telemetry/config.js';
import { removePiiAttributes } from './telemetry/http.js';

/**
 * Azure App Service sends `SIGKILL` five seconds after `SIGTERM`, so never let a hung exporter
 * keep the shutdown pending for longer than this.
 */
const shutdownTimeoutMs = 2000;

/**
 * Loads the OpenTelemetry SDK and instrumentations on demand.
 *
 * The module is preloaded with `--import`, so evaluating these packages when telemetry is not
 * configured would add startup time and memory usage to every boot for nothing.
 */
const loadOpenTelemetry = async () => {
  const [
    { NodeSDK },
    { HttpInstrumentation },
    { PgInstrumentation },
    { RedisInstrumentation },
    { UndiciInstrumentation },
  ] = await Promise.all([
    import('@opentelemetry/sdk-node'),
    import('@opentelemetry/instrumentation-http'),
    import('@opentelemetry/instrumentation-pg'),
    import('@opentelemetry/instrumentation-redis'),
    import('@opentelemetry/instrumentation-undici'),
  ]);

  return {
    NodeSDK,
    HttpInstrumentation,
    PgInstrumentation,
    RedisInstrumentation,
    UndiciInstrumentation,
  };
};

const startTelemetry = async (config: TelemetryConfig) => {
  const {
    NodeSDK,
    HttpInstrumentation,
    PgInstrumentation,
    RedisInstrumentation,
    UndiciInstrumentation,
  } = await loadOpenTelemetry();

  const sdk = new NodeSDK({
    serviceName: config.serviceName,
    // Do not pass a trace exporter: let `NodeSDK` select it from the standard environment
    // variables (`OTEL_EXPORTER_OTLP_PROTOCOL`, default `http/protobuf`).
    // This feature only produces traces; without this, `NodeSDK` also creates a default OTLP
    // metrics pipeline whenever an endpoint is configured.
    metricReaders: [],
    instrumentations: [
      // The hook runs after the HTTP instrumentation records its attributes and before the span
      // ends, so it can drop the raw path, query string, and peer IPs before export.
      new HttpInstrumentation({ applyCustomAttributesOnSpan: removePiiAttributes }),
      new PgInstrumentation(),
      new RedisInstrumentation(),
      // `fetch`/`ky` calls go through undici; its hooks run after the URL attributes are recorded
      // and after the peer addresses are added to the span.
      new UndiciInstrumentation({
        requestHook: removePiiAttributes,
        responseHook: removePiiAttributes,
      }),
    ],
  });

  try {
    sdk.start();
  } catch (error: unknown) {
    // eslint-disable-next-line no-console -- this module is preloaded before the app logger exists
    console.error('Failed to start OpenTelemetry tracing:', error);
    return;
  }

  // eslint-disable-next-line no-console -- this module is preloaded before the app logger exists
  console.info(`OpenTelemetry tracing started, endpoint = ${config.endpoint}`);

  const shutdown = async () => {
    await Promise.race([
      sdk.shutdown().catch((error: unknown) => {
        // eslint-disable-next-line no-console -- this module is preloaded before the app logger exists
        console.error('Failed to shut down OpenTelemetry tracing:', error);
      }),
      new Promise<void>((resolve) => {
        setTimeout(resolve, shutdownTimeoutMs).unref();
      }),
    ]);
  };

  // Do not exit the process here; the application's own graceful shutdown owns process exit.
  process.once('SIGTERM', () => {
    void shutdown();
  });
  process.once('SIGINT', () => {
    void shutdown();
  });
};

// `--import` is inherited by Worker threads; only the main thread should own the SDK.
if (isMainThread) {
  // `--import` runs before `src/index.ts` loads `.env`, so load it here for the `OTEL_*` variables.
  await loadDotEnv();

  const config = resolveTelemetryConfig(process.env, isMainThread);

  if (config) {
    // `--import` waits for this module to finish, so instrumentations are registered before the
    // application entry point (and thus Koa, pg, redis, and undici) is loaded.
    try {
      await startTelemetry(config);
    } catch (error: unknown) {
      // eslint-disable-next-line no-console -- this module is preloaded before the app logger exists
      console.error('Failed to initialize OpenTelemetry tracing:', error);
    }
  }
}
