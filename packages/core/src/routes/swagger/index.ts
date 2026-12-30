import type { AnonymousRouter } from '../types.js';

import { buildManagementApiDocument, type ManagementApiExclusions } from './utils/management.js';
import type { UnknownRouter } from './utils/operation.js';

/**
 * Attach the `/swagger.json` route which returns the generated OpenAPI document for the
 * management APIs.
 *
 * @param router The router to attach the route to.
 * @param allRouters All management API routers. This is used to generate the OpenAPI document.
 * @param exclusions Documentation for routes omitted from the router set.
 */
export default function swaggerRoutes<T extends AnonymousRouter, R extends UnknownRouter>(
  router: T,
  allRouters: R[],
  exclusions?: ManagementApiExclusions
) {
  router.get('/swagger.json', async (ctx, next) => {
    // Exclude interaction routes as they are deprecated.
    ctx.body = await buildManagementApiDocument(allRouters, ['interaction'], ctx, exclusions);

    return next();
  });
}
