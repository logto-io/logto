import type { ConnectorSession, SocialUserInfo } from '@logto/connector-kit';
import {
  connectorSessionGuard,
  GoogleConnector,
  isExternalGoogleOneTap,
  isGoogleOneTap as isGoogleOneTapChecker,
  logtoGoogleOneTapCookieKey,
} from '@logto/connector-kit';
import type { SocialConnectorPayload } from '@logto/schemas';
import { ConnectorType } from '@logto/schemas';
import type { Context } from 'koa';
import type { Provider } from 'oidc-provider';
import { z } from 'zod';

import { updateInteractionResult } from '#src/libraries/session/interaction.js';
import type { WithLogContext } from '#src/middleware/koa-audit-log.js';
import type TenantContext from '#src/tenants/TenantContext.js';
import assertThat from '#src/utils/assert-that.js';
import { safeCompare } from '#src/utils/safe-compare.js';

import { assertTrustedSiweRedirectUri } from './siwe.js';

type SocialAuthorizationUrlPayload = {
  connectorId: string;
  state: string;
  redirectUri: string;
  scope?: string;
};

export const createSocialAuthorizationUrl = async (
  ctx: WithLogContext,
  { provider, connectors, envSet, queries }: TenantContext,
  payload: SocialAuthorizationUrlPayload
) => {
  const { getLogtoConnectorById } = connectors;

  const { connectorId, state, redirectUri, scope } = payload;
  assertThat(state && redirectUri, 'session.insufficient_info');

  const connector = await getLogtoConnectorById(connectorId);

  assertThat(connector.type === ConnectorType.Social, 'connector.unexpected_type');

  await assertTrustedSiweRedirectUri({ envSet, queries }, connector.metadata.target, redirectUri);

  const {
    headers: { 'user-agent': userAgent },
  } = ctx.request;

  const { jti } = await provider.interactionDetails(ctx.req, ctx.res);

  return connector.getAuthorizationUri(
    {
      state,
      redirectUri,
      scope,
      /**
       * For POST /authn/saml/:connectorId API, we need to block requests
       * for non-SAML connector (relies on connectorFactoryId) and for a session
       * created by another connector (relies on connectorId).
       */
      connectorId,
      connectorFactoryId: connector.metadata.id,
      jti,
      headers: { userAgent },
    },
    async (connectorStorage: ConnectorSession) =>
      assignConnectorSessionResult(ctx, provider, connectorStorage)
  );
};

export const verifySocialIdentity = async (
  { connectorId, connectorData }: SocialConnectorPayload,
  ctx: WithLogContext,
  { provider, libraries }: TenantContext
): Promise<SocialUserInfo> => {
  const {
    socials: { getUserInfo, getConnector },
  } = libraries;

  const log = ctx.createLog('Interaction.SignIn.Identifier.Social.Submit');
  log.append({ connectorId, connectorData });

  const connector = await getConnector(connectorId);

  // Verify the CSRF token if it's a Google connector and has credential (a Google One Tap
  // verification)
  if (connector.metadata.id === GoogleConnector.factoryId && isGoogleOneTapChecker(connectorData)) {
    if (isExternalGoogleOneTap(connectorData)) {
      assertThat(
        safeCompare(
          connectorData[GoogleConnector.oneTapParams.credential],
          ctx.cookies.get(logtoGoogleOneTapCookieKey)
        ),
        'session.google_one_tap.cookie_mismatch'
      );
    } else {
      const csrfToken = connectorData[GoogleConnector.oneTapParams.csrfToken];
      const value = ctx.cookies.get(GoogleConnector.oneTapParams.csrfToken);
      assertThat(safeCompare(value, csrfToken), 'session.csrf_token_mismatch');
    }
  }

  const userInfo = await getUserInfo(connectorId, connectorData, async () =>
    getConnectorSessionResult(ctx, provider, connectorId)
  );

  // Nested so a connector field such as Feishu's `userId` cannot replace the log's Logto `userId`.
  log.append({ userInfo });

  return userInfo;
};

export const assignConnectorSessionResult = async (
  ctx: Context,
  provider: Provider,
  connectorSession: ConnectorSession
) => {
  const details = await provider.interactionDetails(ctx.req, ctx.res);
  await updateInteractionResult(ctx, provider, {
    ...details.result,
    connectorSession,
  });
};

export const getConnectorSessionResult = async (
  ctx: Context,
  provider: Provider,
  connectorId: string
): Promise<ConnectorSession> => {
  const { result } = await provider.interactionDetails(ctx.req, ctx.res);

  const signInResult = z
    .object({
      connectorSession: connectorSessionGuard,
    })
    .safeParse(result);

  assertThat(result && signInResult.success, 'session.connector_validation_session_not_found');

  const { connectorSession, ...rest } = result;
  await updateInteractionResult(ctx, provider, rest);

  const { connectorId: sessionConnectorId } = signInResult.data.connectorSession;

  // Each connector chooses what its session stores, so a session may carry no connector ID to compare.
  assertThat(
    !sessionConnectorId || sessionConnectorId === connectorId,
    'session.connector_validation_session_not_found'
  );

  return signInResult.data.connectorSession;
};
