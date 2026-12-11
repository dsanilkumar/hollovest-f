import { createServer, type Server, type IncomingMessage, type ServerResponse } from 'node:http';
import { randomUUID } from 'node:crypto';
import { config } from './core/config';
import { audit } from './core/audit';
import { ApiError, clientIp, match, readJson, type AuthedCtx, type Route } from './core/http';
import { log } from './core/logger';
import { can } from './auth/rbac';
import { readToken, sessionUser } from './auth/sessions';
import type { Store } from './data/store';
import { buildRoutes } from './modules/routes';

export function createApp(store: Store, serveWeb?: (req: IncomingMessage, res: ServerResponse) => void): Server {
  const routes = buildRoutes(store);
  // localhost and 127.0.0.1 name the same local web server.
  const allowedOrigins = new Set([config.webOrigin, config.webOrigin.replace('//localhost', '//127.0.0.1'), config.webOrigin.replace('//127.0.0.1', '//localhost')]);
  return createServer(async (req, res) => {
    if (serveWeb && !(req.url ?? '/').startsWith('/api/')) { serveWeb(req, res); return; }
    const started = Date.now(), requestId = randomUUID();
    const headers: Record<string, string> = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-request-id': requestId };
    let status = 200, body: unknown, path = '', actor = 'anonymous';
    try {
      let url: URL;
      try { url = new URL('http://internal' + (req.url?.startsWith('/') ? req.url : '/')); }
      catch { throw new ApiError(400, 'BAD_REQUEST', 'Invalid request target'); }
      path = url.pathname;
      let route: Route | undefined, params: Record<string, string> = {};
      for (const r of routes) { const m = r.method === req.method ? match(r.path, url.pathname) : null; if (m) { route = r; params = m; break; } }
      if (!route) throw new ApiError(404, 'NOT_FOUND', 'Route not found');
      const mutating = req.method !== 'GET';
      if (mutating && req.headers.origin && !allowedOrigins.has(req.headers.origin)) throw new ApiError(403, 'BAD_ORIGIN', 'Origin not allowed');
      if (mutating && req.headers['x-requested-with'] !== 'holloconnect') throw new ApiError(403, 'CSRF', 'Missing X-Requested-With header');
      const uid = sessionUser(readToken(req.headers.cookie));
      const user = store.data.users.find(u => u.id === uid) ?? null;
      actor = user?.email ?? actor;
      if (!route.public && !user) throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in required');
      if (route.permission && user && !can(user, route.permission)) throw new ApiError(403, 'FORBIDDEN', 'Your role does not allow this action');
      const ctx = { req, params, query: url.searchParams, body: mutating ? await readJson(req) : {}, user, setCookie: (v: string) => { headers['set-cookie'] = v; } };
      const handler = route.handler;
      body = { data: mutating ? store.transaction(() => handler(ctx as AuthedCtx)) : handler(ctx as AuthedCtx) };
      if (path === '/api/auth/login') actor = (body as { data: { email: string } }).data.email;
    } catch (err) {
      if (err instanceof ApiError) { status = err.status; body = { error: { code: err.code, message: err.message, details: err.details, requestId } }; }
      else { status = 500; body = { error: { code: 'INTERNAL', message: 'Unexpected server error', requestId } }; log('error', 'unhandled', { requestId, error: String(err) }); }
    }
    if (req.method !== 'GET' || status === 403) audit(store.file, { event: `${req.method} ${path}`, actor, ip: clientIp(req), status, requestId });
    res.writeHead(status, headers); res.end(JSON.stringify(body));
    log(status >= 500 ? 'error' : 'info', 'request', { requestId, method: req.method, path, status, ms: Date.now() - started });
  });
}
