import { createServer, request } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

try { process.loadEnvFile(join(dirname(fileURLToPath(import.meta.url)), '../../.env')); } catch { /* .env is optional */ }
const dist = join(dirname(fileURLToPath(import.meta.url)), 'dist');
const port = Number(process.env.WEB_PORT ?? 3000);
const api = new URL(process.env.API_URL ?? 'http://127.0.0.1:4000');
const files: Record<string, [string, string]> = { '/': ['index.html', 'text/html'], '/app.js': ['app.js', 'text/javascript'], '/app.css': ['app.css', 'text/css'] };

createServer(async (req, res) => {
  const path = (req.url ?? '/').split('?')[0]!;
  if (path.startsWith('/api/')) {
    const upstream = request({ hostname: api.hostname, port: api.port, path: req.url, method: req.method, headers: { ...req.headers, 'x-forwarded-for': req.socket.remoteAddress ?? 'unknown' } }, r => { res.writeHead(r.statusCode ?? 502, r.headers); r.pipe(res); });
    upstream.on('error', () => { res.writeHead(502, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { code: 'API_DOWN', message: 'The API is not running' } })); });
    req.pipe(upstream); return;
  }
  const f = files[path];
  if (!f) { res.writeHead(404); res.end('Not found'); return; }
  try {
    const body = await readFile(join(dist, f[0]));
    res.writeHead(200, { 'content-type': f[1] + '; charset=utf-8', 'x-frame-options': 'DENY', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'" });
    res.end(body);
  } catch { res.writeHead(500); res.end('Run "npm run build" first'); }
}).listen(port, '127.0.0.1', () => console.log(`web on http://localhost:${port}`));
