import { createHash, randomBytes } from 'node:crypto';
import { config } from '../core/config';

// In-memory session store: sessions end when the API restarts. Swap for a database table in a later phase.
const sessions = new Map<string, { userId: string; expires: number }>();
const key = (t: string) => createHash('sha256').update(t).digest('hex');
export const COOKIE = 'hc_session';

export function createSession(userId: string): string {
  const token = randomBytes(32).toString('base64url');
  sessions.set(key(token), { userId, expires: Date.now() + config.sessionHours * 3_600_000 });
  return token;
}
export function sessionUser(token: string | undefined): string | null {
  if (!token) return null;
  const s = sessions.get(key(token));
  if (!s) return null;
  if (s.expires < Date.now()) { sessions.delete(key(token)); return null; }
  return s.userId;
}
export function destroySession(token: string | undefined): void { if (token) sessions.delete(key(token)); }
export function destroyUserSessions(userId: string): void { for (const [k, s] of sessions) if (s.userId === userId) sessions.delete(k); }
export function readToken(cookie: string | undefined): string | undefined {
  return cookie?.split(';').map(c => c.trim()).find(c => c.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
}
export const cookieHeader = (token: string, maxAge: number): string =>
  `${COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${config.production ? '; Secure' : ''}`;
