import type { IncomingMessage } from 'node:http';
import type { ZodType, ZodTypeDef } from 'zod';
import type { User } from '../../../../packages/shared/types';

/** The web server on loopback overwrites X-Forwarded-For; the header is ignored from any other peer. */
export function clientIp(req: IncomingMessage): string {
  const peer = req.socket.remoteAddress ?? 'unknown';
  const forwarded = req.headers['x-forwarded-for'];
  return /^(::1|127\.|::ffff:127\.)/.test(peer) && typeof forwarded === 'string' ? forwarded : peer;
}

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) { super(message); }
}
export interface Ctx { req: IncomingMessage; params: Record<string, string>; query: URLSearchParams; body: unknown; user: User | null; setCookie: (v: string) => void }
export type AuthedCtx = Ctx & { user: User };
export interface Route { method: string; path: string; permission: string | null; public?: boolean; handler: (c: AuthedCtx) => unknown }

export function parse<T>(schema: ZodType<T, ZodTypeDef, unknown>, input: unknown): T {
  const r = schema.safeParse(input);
  if (!r.success) throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid input', r.error.issues.map(i => ({ field: i.path.join('.'), message: i.message })));
  return r.data;
}
export function match(pattern: string, path: string): Record<string, string> | null {
  const a = pattern.split('/'), b = path.split('/');
  if (a.length !== b.length) return null;
  const out: Record<string, string> = {};
  for (let i = 0; i < a.length; i++) {
    const p = a[i]!, v = b[i]!;
    if (p.startsWith(':')) out[p.slice(1)] = v; else if (p !== v) return null;
  }
  return out;
}
export async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = []; let size = 0;
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > 100_000) throw new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Request body too large');
    chunks.push(c as Buffer);
  }
  if (!size) return {};
  if (!req.headers['content-type']?.startsWith('application/json')) throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Use application/json');
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new ApiError(400, 'INVALID_JSON', 'Malformed JSON'); }
}
