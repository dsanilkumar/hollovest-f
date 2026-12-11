import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './core/config';
import { createApp } from './app';
import { acquireLock, JsonStore } from './data/store';

// Same-origin web and API server for the fictional-data demo.
const dist = join(dirname(fileURLToPath(import.meta.url)), '../../web/dist');
const files: Record<string, [string, string]> = {
  '/': ['index.html', 'text/html'],
  '/app.js': ['app.js', 'text/javascript'],
  '/app.css': ['app.css', 'text/css'],
};
const port = Number(process.env.PORT ?? process.env.WEB_PORT ?? 3000);
const host = config.hostedDemo ? '0.0.0.0' : '127.0.0.1';
const release = acquireLock(config.dataFile);
process.on('exit', release);
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => process.exit(0));
const store = new JsonStore();
createApp(store, (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end(); return; }
  const path = (req.url ?? '/').split('?')[0]!;
  const f = Object.hasOwn(files, path) ? files[path] : undefined;
  if (!f) { res.writeHead(404); res.end('Not found'); return; }
  readFile(join(dist, f[0])).then(body => {
    res.writeHead(200, {
      'content-type': f[1] + '; charset=utf-8',
      'x-frame-options': 'DENY',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'",
      'cache-control': 'no-cache',
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  }, () => { res.writeHead(500); res.end('Run npm run build first'); });
}).listen(port, host, () => console.log(`HolloVest listening on http://${host}:${port}`));
