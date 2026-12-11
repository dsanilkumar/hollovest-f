import { useCallback, useEffect, useState } from 'react';

export class RequestError extends Error { constructor(public status: number, message: string) { super(message); } }
export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const res = await fetch('/api' + path, { method, headers: { 'x-requested-with': 'holloconnect', ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined }).catch(() => { throw new RequestError(0, 'Cannot reach the server. Check that it is running, then reload.'); });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new Event('hc:signout'));
    const d = json.error?.details?.map((x: { field: string; message: string }) => `${x.field}: ${x.message}`).join('; ');
    throw new RequestError(res.status, d || json.error?.message || 'The API is not reachable');
  }
  return json.data as T;
}
export function useData<T>(path: string) {
  const [state, set] = useState<{ data: T | null; error: string; path: string }>({ data: null, error: '', path });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    api<T>(path).then(data => { if (live) set({ data, error: '', path }); }, (e: Error) => { if (live) set({ data: null, error: e.message, path }); });
    return () => { live = false; };
  }, [path, tick]);
  const reload = useCallback(() => setTick(t => t + 1), []);
  return { data: state.data, error: state.error, reload };
}
export const inr = (n: number) => n >= 1e7 ? `₹${+(n / 1e7).toFixed(2)} Cr` : n >= 1e5 ? `₹${+(n / 1e5).toFixed(2)} L` : `₹${n.toLocaleString('en-IN')}`;
export const when = (iso: string | null) => iso ? new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : 'Never';
