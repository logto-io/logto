import type { MiddlewareType } from 'koa';
import { type IRouterParamContext } from 'koa-router';

import type TenantContext from '#src/tenants/TenantContext.js';

import ExperienceInteraction from '../classes/experience-interaction.js';
import { experienceRoutes } from '../const.js';
import { type WithHooksAndLogsContext } from '../types.js';

export type WithExperienceInteractionContext<
  ContextT extends IRouterParamContext = IRouterParamContext,
> = ContextT & {
  experienceInteraction: ExperienceInteraction;
};

/**
 * White-listed endpoints that does not require an validation and initialization of `ExperienceInteraction`.
 */
const whiteListedEndpoint = [
  // PUT /experience:  New ExperienceInteraction instance supposed to be created for this request.
  {
    method: 'PUT',
    path: `${experienceRoutes.prefix}`,
  },
  // GET /experience/sso-connectors:  Fetch available SSO connectors for a given email, no interaction needed.
  {
    method: 'GET',
    path: `${experienceRoutes.prefix}/sso-connectors`,
  },
  // POST /experience/preflight/sign-in-passkey/authentication:  Generate WebAuthn authentication options for passkey sign-in, no interaction needed.
  {
    method: 'POST',
    path: `${experienceRoutes.prefix}/preflight/sign-in-passkey/authentication`,
  },
  // POST /experience/abort:  Finish the interaction with an OAuth error. The endpoint must work
  // regardless of the interaction storage state: by the time an error surfaces, the interaction
  // may not have been initialized yet, or may be at a step (e.g. consent) that stores no
  // experience interaction data.
  {
    method: 'POST',
    path: experienceRoutes.abort,
  },
  // GET /experience/interaction/direct-sign-in:  Reads the OIDC request parameters only. It must
  // work before the experience interaction is initialized, e.g. when requesting the authorization
  // URL fails, so it cannot depend on interaction storage.
  {
    method: 'GET',
    path: experienceRoutes.directSignIn,
  },
  // Account selection reads and completes the OIDC prompt before sign-in initializes Experience.
  { method: 'GET', path: experienceRoutes.selectAccount },
  { method: 'POST', path: experienceRoutes.selectAccount },
];

/**
 * @overview This middleware initializes the `ExperienceInteraction` for the current request.
 * The `ExperienceInteraction` instance is used to manage all the data related to the current interaction.
 * All the interaction data is stored using oidc-provider's interaction session.
 *
 * @see {@link https://github.com/panva/node-oidc-provider/blob/main/docs/README.md#user-flows}
 */
export default function koaExperienceInteraction<
  StateT,
  ContextT extends WithHooksAndLogsContext,
  ResponseT,
>(
  tenant: TenantContext
): MiddlewareType<StateT, WithExperienceInteractionContext<ContextT>, ResponseT> {
  return async (ctx, next) => {
    const {
      interactionDetails,
      request: { method, path },
    } = ctx;

    // Skip initializing `ExperienceInteraction` for white-listed endpoints.
    if (
      whiteListedEndpoint.some((endpoint) => endpoint.method === method && endpoint.path === path)
    ) {
      return next();
    }

    ctx.experienceInteraction = new ExperienceInteraction(ctx, tenant, interactionDetails);

    try {
      await next();
    } catch (error) {
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- make sure the interaction is initialized
      if (ctx.experienceInteraction) {
        ctx.prependAllLogEntries({
          interaction: ctx.experienceInteraction.toJson(),
          userId: ctx.experienceInteraction.identifiedUserId,
        });
      }

      throw error;
    }
  };
}
