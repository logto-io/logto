import { removePiiAttributes } from './http.js';

const { jest } = import.meta;

const nodeSdkConfiguration = jest.fn();
const instrumentationConfiguration = jest.fn();
const startMock = jest.fn(() => {
  throw new Error('mock start failure');
});

class MockNodeSDK {
  constructor(configuration: unknown) {
    nodeSdkConfiguration(configuration);
  }

  start() {
    startMock();
  }
}

class MockInstrumentation {
  constructor(configuration?: unknown) {
    instrumentationConfiguration(configuration);
  }

  get instrumentationName() {
    return 'mock';
  }
}

jest.unstable_mockModule('node:worker_threads', () => ({
  isMainThread: true,
}));

jest.unstable_mockModule('@opentelemetry/sdk-node', () => ({
  NodeSDK: MockNodeSDK,
}));

jest.unstable_mockModule('@opentelemetry/instrumentation-http', () => ({
  HttpInstrumentation: MockInstrumentation,
}));

jest.unstable_mockModule('@opentelemetry/instrumentation-pg', () => ({
  PgInstrumentation: MockInstrumentation,
}));

jest.unstable_mockModule('@opentelemetry/instrumentation-redis', () => ({
  RedisInstrumentation: MockInstrumentation,
}));

jest.unstable_mockModule('@opentelemetry/instrumentation-undici', () => ({
  UndiciInstrumentation: MockInstrumentation,
}));

const consoleError = jest.spyOn(console, 'error').mockImplementation();
const previousEndpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT;
process.env.OTEL_EXPORTER_OTLP_ENDPOINT = 'http://localhost:4318';

await import('../telemetry.js');

describe('telemetry bootstrap', () => {
  afterAll(() => {
    consoleError.mockRestore();

    if (previousEndpoint === undefined) {
      Reflect.deleteProperty(process.env, 'OTEL_EXPORTER_OTLP_ENDPOINT');
    } else {
      process.env.OTEL_EXPORTER_OTLP_ENDPOINT = previousEndpoint;
    }
  });

  it('creates a traces-only SDK with the resolved service name', () => {
    expect(nodeSdkConfiguration).toHaveBeenCalledWith(
      expect.objectContaining({ serviceName: 'logto-core', metricReaders: [] })
    );
  });

  it('installs the PII-removing hook on the HTTP instrumentation', () => {
    expect(instrumentationConfiguration).toHaveBeenCalledWith({
      applyCustomAttributesOnSpan: removePiiAttributes,
    });
  });

  it('installs the PII-removing hooks on the undici instrumentation', () => {
    expect(instrumentationConfiguration).toHaveBeenCalledWith({
      requestHook: removePiiAttributes,
      responseHook: removePiiAttributes,
    });
  });

  it('does not throw when sdk.start() throws', () => {
    expect(startMock).toHaveBeenCalled();
    expect(consoleError).toHaveBeenCalledWith(
      'Failed to start OpenTelemetry tracing:',
      expect.any(Error)
    );
  });
});
