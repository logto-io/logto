import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { loadDotEnv, resolveTelemetryConfig } from './config.js';

const endpoint = 'http://localhost:4318';
const tracesEndpoint = 'http://localhost:4317';

const baseEnv = { OTEL_EXPORTER_OTLP_ENDPOINT: endpoint };

describe('resolveTelemetryConfig()', () => {
  it('returns undefined when no OTLP endpoint is configured', () => {
    expect(resolveTelemetryConfig({}, true)).toBeUndefined();
  });

  it('returns the configuration when the endpoint is set and dev features are enabled', () => {
    expect(resolveTelemetryConfig({ ...baseEnv, DEV_FEATURES_ENABLED: 'true' }, true)).toEqual({
      endpoint,
      serviceName: 'logto-core',
    });
  });

  it('supports OTEL_EXPORTER_OTLP_TRACES_ENDPOINT', () => {
    expect(
      resolveTelemetryConfig({ OTEL_EXPORTER_OTLP_TRACES_ENDPOINT: tracesEndpoint }, true)
    ).toEqual({ endpoint: tracesEndpoint, serviceName: 'logto-core' });
  });

  it('prefers OTEL_EXPORTER_OTLP_TRACES_ENDPOINT over the base endpoint', () => {
    expect(
      resolveTelemetryConfig(
        {
          ...baseEnv,
          OTEL_EXPORTER_OTLP_TRACES_ENDPOINT: tracesEndpoint,
        },
        true
      )
    ).toEqual({ endpoint: tracesEndpoint, serviceName: 'logto-core' });
  });

  it('returns undefined in production when dev features are not enabled', () => {
    expect(resolveTelemetryConfig({ ...baseEnv, NODE_ENV: 'production' }, true)).toBeUndefined();
  });

  it('returns undefined in production when dev features are explicitly disabled', () => {
    expect(
      resolveTelemetryConfig(
        { ...baseEnv, NODE_ENV: 'production', DEV_FEATURES_ENABLED: 'false' },
        true
      )
    ).toBeUndefined();
  });

  it('returns the configuration in production when dev features are enabled', () => {
    expect(
      resolveTelemetryConfig(
        { ...baseEnv, NODE_ENV: 'production', DEV_FEATURES_ENABLED: 'true' },
        true
      )
    ).toEqual({ endpoint, serviceName: 'logto-core' });
  });

  it('returns undefined when OTEL_SDK_DISABLED is true', () => {
    expect(resolveTelemetryConfig({ ...baseEnv, OTEL_SDK_DISABLED: 'true' }, true)).toBeUndefined();
  });

  it('returns undefined on Worker threads', () => {
    expect(resolveTelemetryConfig({ ...baseEnv }, false)).toBeUndefined();
  });

  it('uses OTEL_SERVICE_NAME when set', () => {
    expect(
      resolveTelemetryConfig({ ...baseEnv, OTEL_SERVICE_NAME: 'custom-service' }, true)
    ).toEqual({ endpoint, serviceName: 'custom-service' });
  });
});

describe('loadDotEnv()', () => {
  it('loads OTEL variables from the nearest `.env` file', async () => {
    const directory = await mkdtemp(path.join(tmpdir(), 'logto-telemetry-'));
    const envFile = path.join(directory, '.env');
    const previousEndpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT;
    const previousServiceName = process.env.OTEL_SERVICE_NAME;

    await writeFile(
      envFile,
      `OTEL_EXPORTER_OTLP_ENDPOINT=${endpoint}\nOTEL_SERVICE_NAME=service-from-env-file\n`
    );
    Reflect.deleteProperty(process.env, 'OTEL_EXPORTER_OTLP_ENDPOINT');
    Reflect.deleteProperty(process.env, 'OTEL_SERVICE_NAME');

    try {
      await expect(loadDotEnv(directory)).resolves.toBe(envFile);
      expect(process.env.OTEL_EXPORTER_OTLP_ENDPOINT).toBe(endpoint);
      expect(resolveTelemetryConfig(process.env, true)).toEqual({
        endpoint,
        serviceName: 'service-from-env-file',
      });
    } finally {
      if (previousEndpoint === undefined) {
        Reflect.deleteProperty(process.env, 'OTEL_EXPORTER_OTLP_ENDPOINT');
      } else {
        process.env.OTEL_EXPORTER_OTLP_ENDPOINT = previousEndpoint;
      }

      if (previousServiceName === undefined) {
        Reflect.deleteProperty(process.env, 'OTEL_SERVICE_NAME');
      } else {
        process.env.OTEL_SERVICE_NAME = previousServiceName;
      }

      await rm(directory, { recursive: true, force: true });
    }
  });
});
