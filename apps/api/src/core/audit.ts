import { appendFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { log } from './logger';

/** Append-only security trail. Records who did what; never request bodies, passwords or tokens. Not tamper-proof. */
export function audit(dataFile: string, entry: { event: string; actor: string; ip: string; target?: string; status: number; requestId: string }): void {
  try { appendFileSync(join(dirname(dataFile), 'audit.log'), JSON.stringify({ time: new Date().toISOString(), ...entry }) + '\n', { mode: 0o600 }); }
  catch (e) { log('error', 'audit write failed', { error: String(e) }); }
}
