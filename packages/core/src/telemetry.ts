import { isMainThread } from 'node:worker_threads';

import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http';
import { PgInstrumentation } from '@opentelemetry/instrumentation-pg';
import { RedisInstrumentation } from '@opentelemetry/instrumentation-redis';
import { UndiciInstrumentation } from '@opentelemetry/instrumentation-undici';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { NodeSDK } from '@opentelemetry/sdk-node';
import { ATTR_SERVICE_NAME } from '@opentelemetry/semantic-conventions';

import { type TelemetryConfig, loadDotEnv, resolveTelemetryConfig } from './telemetry/config.js';

/**
 * Azure App Service sends `SIGKILL` five seconds after `SIGTERM`, so never let a hung exporter
 * keep the shutdown pending for longer than this.
 */
const shutdownTimeoutMs = 2000;

const startTelemetry = (config: TelemetryConfig) => {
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
    startTelemetry(config);
  } else {
    // eslint-disable-next-line no-console -- this module is preloaded before the app logger exists
    console.info('OpenTelemetry tracing is not enabled, SDK not started');
  }
}
