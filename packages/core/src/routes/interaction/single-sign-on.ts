import { InteractionEvent, LogtoActionKey, SignInMode } from '@logto/schemas';
import type Router from 'koa-router';
import { type IRouterParamContext } from 'koa-router';
import { z } from 'zod';

import { EnvSet } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import { assignInteractionResults } from '#src/libraries/session/index.js';
import { getSingleSignOnAuthenticationResult } from '#src/libraries/verification-helpers/single-sign-on-session.js';
import {
  authorizationUrlPayloadGuard,
  getSsoAuthentication,
  getSsoAuthorizationUrl,
  handleSsoAuthentication,
  registerWithSsoAuthentication,
} from '#src/libraries/verification-helpers/single-sign-on.js';
import { type WithLogContext } from '#src/middleware/koa-audit-log.js';
import koaGuard from '#src/middleware/koa-guard.js';
import type { WithInteractionDetailsContext } from '#src/middleware/koa-interaction-details.js';
import type TenantContext from '#src/tenants/TenantContext.js';
import assertThat from '#src/utils/assert-that.js';

import { interactionPrefix, ssoPath } from './const.js';
import koaInteractionHooks from './middleware/koa-interaction-hooks.js';
import koaInteractionSie from './middleware/koa-interaction-sie.js';
import { getInteractionStorage, storeInteractionResult } from './utils/interaction.js';
import { verifyNewPrimaryEmail } from './utils/sign-in-experience-validation.js';

export default function singleSignOnRoutes<T extends IRouterParamContext>(
  router: Router<unknown, WithInteractionDetailsContext<WithLogContext<T>>>,
  tenant: TenantContext
) {
  const { provider, libraries, queries } = tenant;

  const { ssoConnectors: ssoConnectorsLibrary } = libraries;

  // Create SSO authorization url for user interaction
  router.post(
    `${interactionPrefix}/${ssoPath}/:connectorId/authorization-url`,
    koaGuard({
      params: z.object({
        connectorId: z.string(),
      }),
      body: authorizationUrlPayloadGuard,
      status: [200, 500, 404],
      response: z.object({
        redirectTo: z.string(),
      }),
    }),
    async (ctx, next) => {
      const { guard, createLog } = ctx;

      const {
        params: { connectorId },
        body: payload,
      } = guard;

      /* 
        Create a new sign-in interaction directly. 
        Unlike our existing interaction APIs, to simplify the call stack, client side does not need to call the PUT interaction API ahead.
        This step is necessary for our interaction hooks to work. As it reads the event from the interaction storage.
       */
      createLog(`Interaction.SignIn.Update`);
      await storeInteractionResult({ event: InteractionEvent.SignIn }, ctx, provider);

      // Will throw 404 if connector not found, or not supported
      const connectorData = await ssoConnectorsLibrary.getSsoConnectorById(connectorId);

      const redirectTo = await getSsoAuthorizationUrl(ctx, tenant, connectorData, payload);
      ctx.body = { redirectTo };

      return next();
    }
  );

  // Verify the user's single sign on identity and sign in the user
  router.post(
    `${interactionPrefix}/${ssoPath}/:connectorId/authentication`,
    koaGuard({
      params: z.object({
        connectorId: z.string(),
      }),
      body: z.record(z.unknown()),
      status: [200, 404, 422, 500],
      response: z.object({
        redirectTo: z.string(),
      }),
    }),
    koaInteractionHooks(libraries),
    async (ctx, next) => {
      const { guard, interactionDetails, assignReleaseOnSuccessInteractionHookResult } = ctx;

      // Check SSO interaction exists
      const { event } = getInteractionStorage(interactionDetails.result);
      assertThat(event === InteractionEvent.SignIn, 'session.connector_session_not_found');

      const {
        params: { connectorId },
        body: data,
      } = guard;

      // Will throw 404 if connector not found, or not supported
      const connectorData = await ssoConnectorsLibrary.getSsoConnectorById(connectorId);

      // Check before `getSsoAuthentication`, so that no result is stored for a refused connector.
      // The enterprise SSO MFA bypass setting is still in development.
      assertThat(
        !EnvSet.values.isDevFeaturesEnabled || connectorData.bypassMfa,
        new RequestError({ code: 'user.sign_in_method_not_enabled', status: 422 })
      );

      // Get authenticated from the SSO provider
      const ssoAuthentication = await getSsoAuthentication(ctx, tenant, connectorData, data);

      // Handle SSO authentication: sign-in or register the user
      const accountId = await handleSsoAuthentication(
        ctx,
        tenant,
        connectorData,
        ssoAuthentication
      );

      await assignInteractionResults(ctx, provider, { login: { accountId } });
      assignReleaseOnSuccessInteractionHookResult({ userId: accountId });

      return next();
    }
  );

  // Register a new user with the given SSO connector authentication result
  router.post(
    `${interactionPrefix}/${ssoPath}/:connectorId/registration`,
    koaGuard({
      params: z.object({
        connectorId: z.string(),
      }),
      status: [200, 400, 404, 403, 422, 500],
      response: z.object({
        redirectTo: z.string(),
      }),
    }),
    koaInteractionSie(queries),
    koaInteractionHooks(libraries),
    async (ctx, next) => {
      const {
        assignReleaseOnSuccessInteractionHookResult,
        appendDataHookContext,
        guard: { params },
      } = ctx;
      const {
        signInExperience: { signInMode },
      } = ctx;

      assertThat(
        signInMode !== SignInMode.SignIn,
        new RequestError({ code: 'auth.forbidden', status: 403 })
      );

      // Only the Experience API runs the Pre-register action, so legacy refuses while it's enabled.
      assertThat(
        !(await libraries.actions.isActionEnabled(LogtoActionKey.PreRegister)),
        new RequestError({ code: 'action.registration_denied', status: 422 })
      );

      // Throw 404 if no related session found
      const authenticationResult = await getSingleSignOnAuthenticationResult(
        ctx,
        provider,
        params.connectorId
      );

      // Read the setting again, as it may have changed since the result was stored.
      // The enterprise SSO MFA bypass setting is still in development.
      if (EnvSet.values.isDevFeaturesEnabled) {
        const { bypassMfa } = await ssoConnectorsLibrary.getSsoConnectorById(params.connectorId);
        assertThat(
          bypassMfa,
          new RequestError({ code: 'user.sign_in_method_not_enabled', status: 422 })
        );
      }

      await verifyNewPrimaryEmail(authenticationResult.userInfo.email, ctx.signInExperience);

      const user = await registerWithSsoAuthentication(ctx, tenant, authenticationResult);
      const { id: accountId } = user;

      await assignInteractionResults(ctx, provider, { login: { accountId } });

      // Trigger webhooks
      assignReleaseOnSuccessInteractionHookResult({ userId: accountId });
      appendDataHookContext('User.Created', { user });

      return next();
    }
  );

  // Get the available SSO connectors for the user to choose from by a given email
  router.get(
    `${interactionPrefix}/${ssoPath}/connectors`,
    koaGuard({
      query: z.object({
        email: z.string().email(),
      }),
      status: [200, 400],
      response: z.string().array(),
    }),
    koaInteractionSie(queries),
    async (ctx, next) => {
      const { email } = ctx.guard.query;
      const {
        signInExperience: { singleSignOnEnabled },
      } = ctx;

      // Return empty array if SSO is not enabled
      if (!singleSignOnEnabled) {
        ctx.body = [];
        return next();
      }

      const connectors = await ssoConnectorsLibrary.getAvailableSsoConnectors();

      const domain = email.split('@')[1];

      assertThat(domain, new RequestError({ code: 'guard.invalid_input', status: 400, email }));

      const normalizedDomain = domain.toLowerCase();
      const availableConnectors = connectors.filter(({ domains }) =>
        domains.some((configuredDomain) => configuredDomain.toLowerCase() === normalizedDomain)
      );

      ctx.body = availableConnectors.map(({ id }) => id);

      return next();
    }
  );
}
