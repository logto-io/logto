import { isMainThread } from 'node:worker_threads';

import { type TelemetryConfig, loadDotEnv, resolveTelemetryConfig } from './telemetry/config.js';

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
    { OTLPTraceExporter },
    { resourceFromAttributes },
    { ATTR_SERVICE_NAME },
    { HttpInstrumentation },
    { PgInstrumentation },
    { RedisInstrumentation },
    { UndiciInstrumentation },
  ] = await Promise.all([
    import('@opentelemetry/sdk-node'),
    import('@opentelemetry/exporter-trace-otlp-http'),
    import('@opentelemetry/resources'),
    import('@opentelemetry/semantic-conventions'),
    import('@opentelemetry/instrumentation-http'),
    import('@opentelemetry/instrumentation-pg'),
    import('@opentelemetry/instrumentation-redis'),
    import('@opentelemetry/instrumentation-undici'),
  ]);

  return {
    NodeSDK,
    OTLPTraceExporter,
    resourceFromAttributes,
    ATTR_SERVICE_NAME,
    HttpInstrumentation,
    PgInstrumentation,
    RedisInstrumentation,
    UndiciInstrumentation,
  };
};

const startTelemetry = async (config: TelemetryConfig) => {
  const {
    NodeSDK,
    OTLPTraceExporter,
    resourceFromAttributes,
    ATTR_SERVICE_NAME,
    HttpInstrumentation,
    PgInstrumentation,
    RedisInstrumentation,
    UndiciInstrumentation,
  } = await loadOpenTelemetry();

  const sdk = new NodeSDK({
    resource: resourceFromAttributes({
      [ATTR_SERVICE_NAME]: config.serviceName,
    }),
    // The exporter reads `OTEL_EXPORTER_OTLP_ENDPOINT` (and related variables) itself.
    traceExporter: new OTLPTraceExporter(),
    instrumentations: [
      new HttpInstrumentation(),
      new PgInstrumentation(),
      new RedisInstrumentation(),
      new UndiciInstrumentation(),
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
  } else {
    // eslint-disable-next-line no-console -- this module is preloaded before the app logger exists
    console.info('OpenTelemetry tracing is not enabled, SDK not started');
  }
}
