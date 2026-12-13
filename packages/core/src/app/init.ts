import fs from 'node:fs/promises';
import type http from 'node:http';
import http2 from 'node:http2';
import path from 'node:path';

import { appInsights } from '@logto/app-insights/node';
import { ConsoleLog } from '@logto/shared';
import { toTitle, trySafe } from '@silverhand/essentials';
import chalk from 'chalk';
import type Koa from 'koa';
import koaLogger from 'koa-logger';
import { nanoid } from 'nanoid';

import { EnvSet } from '#src/env-set/index.js';
import { TenantNotFoundError, tenantPool } from '#src/tenants/index.js';
import { getConsoleLogFromContext } from '#src/utils/console.js';
import { buildAppInsightsTelemetry } from '#src/utils/request.js';
import { getTenantId } from '#src/utils/tenant.js';

const logListening = (type: 'core' | 'admin' = 'core') => {
  const urlSet = type === 'core' ? EnvSet.values.urlSet : EnvSet.values.adminUrlSet;
  const consoleLog = new ConsoleLog(chalk.magenta(type));

  for (const url of urlSet.deduplicated()) {
    consoleLog.info(chalk.bold(`${toTitle(type)} app is running at ${url.toString()}`));
  }
};

const serverTimeout = 120_000;

/**
 * Loads the HTTP/2 tracing helper on demand so `@opentelemetry/api` stays out of the startup path
 * when the tracing dev feature is disabled.
 */
const createHttp2RequestListener = async (requestListener: ReturnType<Koa['callback']>) => {
  const { withHttp2ServerSpans } = await import('../telemetry/http2.js');

  return withHttp2ServerSpans(requestListener);
};

const http2Sessions = new WeakMap<
  http.Server | http2.Http2SecureServer,
  Set<http2.ServerHttp2Session>
>();

/**
 * Close the server's HTTP/2 sessions once their open streams finish, refusing new streams.
 * `Http2SecureServer.close()` leaves established sessions open before Node.js 24.
 */
export const closeHttp2Sessions = (server: http.Server | http2.Http2SecureServer) => {
  for (const session of http2Sessions.get(server) ?? []) {
    session.close();
  }
};

/** Start the core and admin servers, and return them so shutdown can close them. */
export default async function initApp(
  app: Koa
): Promise<Array<http.Server | http2.Http2SecureServer>> {
  app.use(async (ctx, next) => {
    const requestId = nanoid(16);
    const consoleLog = new ConsoleLog(chalk.blue(requestId));
    ctx.requestId = requestId;
    ctx.console = consoleLog;

    await koaLogger({
      transporter: (string, [, _, requestPath]) => {
        // Ignoring static file requests in development since vite will load a crazy amount of files
        if (!EnvSet.values.isProduction && path.basename(requestPath).includes('.')) {
          return;
        }
        consoleLog.plain(string);
      },
    })(ctx, next);

    // Set the header in the end to avoid other middleware from overwriting it
    ctx.set('Logto-Core-Request-Id', requestId);
  });

  app.use(async (ctx, next) => {
    if (EnvSet.values.isDomainBasedMultiTenancy && ['/status', '/'].includes(ctx.URL.pathname)) {
      ctx.status = 204;

      return next();
    }

    const [tenantId, isCustomDomain] = await getTenantId(ctx.URL);

    if (!tenantId) {
      ctx.status = 404;

      return next();
    }

    // If the request is a custom domain of the tenant, use the custom endpoint to build "OIDC issuer"
    // otherwise, build from the default endpoint (subdomain).
    const customEndpoint = isCustomDomain ? ctx.URL.origin : undefined;

    const tenant = await trySafe(tenantPool.get(tenantId, customEndpoint), (error) => {
      ctx.status = error instanceof TenantNotFoundError ? 404 : 500;
      getConsoleLogFromContext(ctx).error(error);
      void appInsights.trackException(error, buildAppInsightsTelemetry(ctx));
    });

    if (!tenant) {
      return next();
    }

    // The request slot is reserved by `tenantPool.get()` so the database pool stays alive until
    // this request finishes; release it exactly once here.
    try {
      await tenant.run(ctx, next);
    } catch (error: unknown) {
      void appInsights.trackException(error, buildAppInsightsTelemetry(ctx));

      throw error;
    } finally {
      tenant.requestEnd();
    }
  });

  const { isHttpsEnabled, httpsCert, httpsKey, urlSet, adminUrlSet } = EnvSet.values;

  if (isHttpsEnabled && httpsCert && httpsKey) {
    const createHttp2Server = async () => {
      // `instrumentation-http` does not patch `http2`, so add a server span for the built-in
      // HTTPS server (HTTP/2 and HTTP/1.1 fallback) while the tracing dev feature is enabled.
      const requestListener = EnvSet.values.isDevFeaturesEnabled
        ? await createHttp2RequestListener(app.callback())
        : app.callback();

      const server = http2.createSecureServer(
        { cert: await fs.readFile(httpsCert), key: await fs.readFile(httpsKey), allowHTTP1: true },
        requestListener
      );
      const sessions = new Set<http2.ServerHttp2Session>();

      server.on('session', (session) => {
        sessions.add(session);
        session.once('close', () => sessions.delete(session));
      });
      http2Sessions.set(server, sessions);

      return server;
    };

    const coreServer = await createHttp2Server();
    coreServer.listen(urlSet.port, () => {
      logListening();
    });
    coreServer.setTimeout(serverTimeout);

    // Create another server if admin localhost enabled
    if (!adminUrlSet.isLocalhostDisabled) {
      const adminServer = await createHttp2Server();
      adminServer.listen(adminUrlSet.port, () => {
        logListening('admin');
      });
      adminServer.setTimeout(serverTimeout);

      return [coreServer, adminServer];
    }

    return [coreServer];
  }

  // Chrome doesn't allow insecure HTTP/2 servers, stick with HTTP for localhost.
  const coreServer = app.listen(urlSet.port, () => {
    logListening();
  });
  coreServer.setTimeout(serverTimeout);

  // Create another server if admin localhost enabled
  if (!adminUrlSet.isLocalhostDisabled) {
    const adminServer = app.listen(adminUrlSet.port, () => {
      logListening('admin');
    });
    adminServer.setTimeout(serverTimeout);

    return [coreServer, adminServer];
  }

  return [coreServer];
}
