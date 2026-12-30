import {
  buildExperienceApiBaseDocument,
  getSupplementDocuments,
  assembleSwaggerDocument,
  buildUserApiBaseDocument,
} from '#src/routes/swagger/utils/documents.js';
import {
  buildManagementApiDocument,
  type ManagementApiExclusions,
} from '#src/routes/swagger/utils/management.js';
import {
  buildRouterObjects,
  groupRoutesByPath,
  type UnknownRouter,
} from '#src/routes/swagger/utils/operation.js';
import { type AnonymousRouter } from '#src/routes/types.js';
import { getRequestOrigin } from '#src/utils/request.js';

type OpenApiRouters<R> = {
  managementExclusions?: ManagementApiExclusions;
  managementRouters: R[];
  experienceRouters: R[];
  userRouters: UnknownRouter[];
};

export default function openapiRoutes<T extends AnonymousRouter, R extends UnknownRouter>(
  router: T,
  { managementRouters, experienceRouters, userRouters, managementExclusions }: OpenApiRouters<R>
) {
  router.get('/.well-known/management.openapi.json', async (ctx, next) => {
    ctx.body = await buildManagementApiDocument(
      managementRouters,
      ['experience', 'interaction', 'account', 'verification'],
      ctx,
      managementExclusions
    );

    return next();
  });

  router.get('/.well-known/experience.openapi.json', async (ctx, next) => {
    const experienceApiRoutes = buildRouterObjects(experienceRouters);
    const { pathMap, tags } = groupRoutesByPath(experienceApiRoutes);

    // Find supplemental documents
    const supplementDocuments = await getSupplementDocuments('routes', {
      includeDirectories: ['experience'],
    });
    const baseDocument = buildExperienceApiBaseDocument(
      pathMap,
      tags,
      getRequestOrigin(ctx.request)
    );

    const data = assembleSwaggerDocument(supplementDocuments, baseDocument, ctx);

    ctx.body = {
      ...data,
      tags: data.tags?.slice().sort((tagA, tagB) => tagA.name.localeCompare(tagB.name)),
    };

    return next();
  });

  router.get('/.well-known/user.openapi.json', async (ctx, next) => {
    const userApiRoutes = buildRouterObjects(userRouters);
    const { pathMap, tags } = groupRoutesByPath(userApiRoutes);

    // Find supplemental documents
    const supplementDocuments = await getSupplementDocuments('routes', {
      includeDirectories: ['account', 'verification'],
    });
    const baseDocument = buildUserApiBaseDocument(pathMap, tags, getRequestOrigin(ctx.request));

    const data = assembleSwaggerDocument(supplementDocuments, baseDocument, ctx);

    ctx.body = {
      ...data,
      tags: data.tags?.slice().sort((tagA, tagB) => tagA.name.localeCompare(tagB.name)),
    };

    return next();
  });
}
