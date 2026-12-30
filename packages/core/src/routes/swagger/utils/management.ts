import type { Context } from 'koa';
import type { IRouterParamContext } from 'koa-router';

import { getRequestOrigin } from '#src/utils/request.js';

import {
  assembleSwaggerDocument,
  buildManagementApiBaseDocument,
  getSupplementDocuments,
} from './documents.js';
import { buildRouterObjects, groupRoutesByPath, type UnknownRouter } from './operation.js';

/** Documentation that belongs to routes omitted from this router set. */
export type ManagementApiExclusions = {
  /** Keys in the custom operation ID dictionary, such as "get /example". */
  customRoutes?: readonly string[];
  /** Supplement paths relative to the routes directory. */
  supplementFiles?: readonly string[];
};

/** Build the management document shared by Swagger and the well-known endpoint. */
export const buildManagementApiDocument = async (
  routers: UnknownRouter[],
  excludeDirectories: string[],
  ctx: IRouterParamContext & Pick<Context, 'request'>,
  exclusions?: ManagementApiExclusions
) => {
  const routes = buildRouterObjects(routers, {
    guardCustomRoutes: true,
    excludedCustomRoutes: exclusions?.customRoutes,
  });
  const { pathMap, tags } = groupRoutesByPath(routes);
  const supplements = await getSupplementDocuments('routes', {
    excludeDirectories,
    excludeFiles: exclusions?.supplementFiles,
  });
  const data = assembleSwaggerDocument(
    supplements,
    buildManagementApiBaseDocument(pathMap, tags, getRequestOrigin(ctx.request)),
    ctx
  );

  return {
    ...data,
    tags: data.tags?.slice().sort((tagA, tagB) => tagA.name.localeCompare(tagB.name)),
  };
};
