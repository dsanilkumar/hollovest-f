import { ApiError } from '../core/http';

const WINDOW = 15 * 60_000;
export function createThrottle() {
  const hits = new Map<string, { n: number; until: number }>();
  const get = (k: string) => { const h = hits.get(k); return h && h.until > Date.now() ? h : undefined; };
  return {
    check(limits: [string, number][]): void {
      if (limits.some(([k, max]) => (get(k)?.n ?? 0) >= max)) throw new ApiError(429, 'TOO_MANY_ATTEMPTS', 'Too many failed attempts. Try again in 15 minutes.');
    },
    fail(keys: string[]): void {
      if (hits.size > 5000) for (const [k, h] of hits) if (h.until <= Date.now()) hits.delete(k);
      for (const k of keys) hits.set(k, { n: (get(k)?.n ?? 0) + 1, until: get(k)?.until ?? Date.now() + WINDOW });
    },
    clear(key: string): void { hits.delete(key); },
  };
}
