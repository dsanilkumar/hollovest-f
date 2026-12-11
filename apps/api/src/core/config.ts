import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
try { process.loadEnvFile(resolve(root, '../../.env')); } catch { /* .env is optional */ }
const env = process.env;
const production = env.NODE_ENV === 'production';
const hostedDemo = env.HOSTED_DEMO === 'true';

/** Published in the first Phase 1 ZIP, so it is treated as compromised. */
export const RETIRED_PASSWORD = 'Demo@Hollo2026';
export const config = {
  production,
  hostedDemo,
  port: Number(env.API_PORT ?? 4000),
  host: env.API_HOST ?? '127.0.0.1',
  dataFile: env.DATA_FILE ?? resolve(root, '.data/db.json'),
  sessionHours: Number(env.SESSION_HOURS ?? 8),
  webOrigin: env.WEB_ORIGIN ?? (hostedDemo ? env.RENDER_EXTERNAL_URL : undefined) ?? 'http://localhost:3000',
  /** Optional. When unset, a random password is generated per account at first seed. */
  demoPassword: env.DEMO_PASSWORD || undefined,
};
if (production && !hostedDemo) throw new Error('Production use is unsupported. HOSTED_DEMO=true explicitly enables fictional-data hosting only.');
if (production && hostedDemo) {
  const origin = new URL(config.webOrigin);
  if (origin.protocol !== 'https:' || origin.origin !== config.webOrigin) throw new Error('Hosted demo requires an HTTPS WEB_ORIGIN without a trailing slash.');
}
if (config.demoPassword !== undefined && (config.demoPassword.length < 12 || config.demoPassword === RETIRED_PASSWORD)) {
  throw new Error('DEMO_PASSWORD must be at least 12 characters and must not be the retired demo password.');
}
