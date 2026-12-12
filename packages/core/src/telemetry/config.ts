import { type Optional, yes } from '@silverhand/essentials';
import dotenv from 'dotenv';
import { findUp } from 'find-up';

export type TelemetryConfig = {
  /** Base or traces-specific OTLP endpoint, e.g. `http://localhost:4318`. */
  endpoint: string;
  /** Value reported as the `service.name` resource attribute. */
  serviceName: string;
};

const defaultServiceName = 'logto-core';

/**
 * Loads the nearest `.env` file, mirroring what `src/index.ts` does for the application.
 *
 * `--import` runs before the application entry, so without this the `OTEL_*` variables defined
 * in `.env` would not be visible to the telemetry bootstrap.
 *
 * @param cwd - Directory to start searching from. Defaults to `process.cwd()`.
 * @returns The path of the loaded `.env` file, if any.
 */
export const loadDotEnv = async (cwd?: string): Promise<Optional<string>> => {
  const envPath = await findUp('.env', cwd ? { cwd } : {});

  if (envPath) {
    dotenv.config({ path: envPath });
  }

  return envPath;
};

/**
 * Resolves the telemetry configuration from the given environment.
 *
 * The SDK is strictly opt-in: without an explicit OTLP endpoint it must not start, otherwise the
 * exporter would fall back to its default target (`localhost:4318`) on every boot.
 *
 * @param env - Environment variables to read.
 * @param isMainThread - Whether the current thread is the main thread.
 * @returns The configuration, or `undefined` when telemetry should stay inactive.
 */
export const resolveTelemetryConfig = (
  env: NodeJS.ProcessEnv,
  isMainThread: boolean
): Optional<TelemetryConfig> => {
  // `--import` is inherited by Worker threads; only the main thread should own the SDK.
  if (!isMainThread) {
    return;
  }

  // OpenTelemetry tracing (dev feature). Remove this guard when releasing.
  const isDevFeaturesEnabled = env.NODE_ENV !== 'production' || yes(env.DEV_FEATURES_ENABLED);

  if (!isDevFeaturesEnabled) {
    return;
  }

  const endpoint = env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT ?? env.OTEL_EXPORTER_OTLP_ENDPOINT;

  if (!endpoint || yes(env.OTEL_SDK_DISABLED)) {
    return;
  }

  return {
    endpoint,
    serviceName: env.OTEL_SERVICE_NAME ?? defaultServiceName,
  };
};
