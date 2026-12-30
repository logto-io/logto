import { OpenAPIV3 } from 'openapi-types';
import Sinon from 'sinon';

import { EnvSet } from '#src/env-set/index.js';

import { buildOperationId, customRoutes, throwByDifference } from './operation-id.js';

describe('throwByDifference', () => {
  afterEach(() => {
    Sinon.restore();
  });

  it('rejects missing or unexpected custom routes after exclusions', () => {
    Sinon.stub(EnvSet, 'values').value({
      ...EnvSet.values,
      isUnitTest: false,
      isIntegrationTest: true,
    });
    const routes = Object.keys(customRoutes);
    const excluded = routes.slice(0, 1);
    const enabled = new Set(routes.slice(1));

    expect(() => {
      throwByDifference(enabled, excluded);
    }).not.toThrow();
    expect(() => {
      throwByDifference(enabled);
    }).toThrow('Missing routes');
    expect(() => {
      throwByDifference(new Set(routes), excluded);
    }).toThrow('Extra routes');
  });
});

describe('buildOperationId', () => {
  it('should return the custom operation id if it exists', () => {
    for (const [path, operationId] of Object.entries(customRoutes)) {
      const [method, pathSegments] = path.split(' ');
      expect(buildOperationId(method! as OpenAPIV3.HttpMethods, pathSegments!)).toBe(operationId);
    }
  });

  it('should handle JIT APIs', () => {
    expect(buildOperationId(OpenAPIV3.HttpMethods.GET, '/footballs/:footballId/jit/bars')).toBe(
      'ListFootballJitBars'
    );
  });

  it('should throw if the path is invalid', () => {
    expect(() =>
      buildOperationId(OpenAPIV3.HttpMethods.GET, '/footballs/:footballId/bar/baz')
    ).toThrow();
    expect(() => buildOperationId(OpenAPIV3.HttpMethods.GET, '/')).toThrow();
  });

  it('should singularize the item for POST requests', () => {
    expect(buildOperationId(OpenAPIV3.HttpMethods.POST, '/footballs/:footballId/bars')).toBe(
      'CreateFootballBar'
    );
  });

  it('should singularize for single item requests', () => {
    expect(buildOperationId(OpenAPIV3.HttpMethods.DELETE, '/footballs/:footballId')).toBe(
      'DeleteFootball'
    );
  });

  it('should use "Get" if the last item is singular', () => {
    expect(buildOperationId(OpenAPIV3.HttpMethods.GET, '/footballs/:footballId/bar')).toBe(
      'GetFootballBar'
    );
  });

  it('should use "List" if the last item is plural', () => {
    expect(buildOperationId(OpenAPIV3.HttpMethods.GET, '/footballs/:footballId/bars')).toBe(
      'ListFootballBars'
    );
  });
});
