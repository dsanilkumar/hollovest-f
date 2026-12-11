import { createContext, useContext, useState } from 'react';
import type { PublicUser } from '../../../../packages/shared/types';

export const UserContext = createContext<PublicUser | null>(null);
export const useCan = () => { const u = useContext(UserContext); return (p: string) => !!u?.permissions.includes(p); };

export const Card = ({ title, action, children, className = '' }: { title?: string; action?: React.ReactNode; children?: React.ReactNode; className?: string }) => (
  <section className={`glass rise p-5 min-w-0 ${className}`}>
    {title && <header className="mb-4 flex items-center justify-between gap-3"><h2 className="text-sm font-semibold tracking-tight">{title}</h2>{action}</header>}
    {children}
  </section>
);
export const Page = ({ title, sub, action, children }: { title: string; sub?: string; action?: React.ReactNode; children?: React.ReactNode }) => (
  <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-semibold tracking-tight">{title}</h1>{sub && <p className="mt-1 text-sm text-mist">{sub}</p>}</div>{action}</div>
    {children}
  </div>
);
export const Badge = ({ children, tone = 'grey' }: { children?: React.ReactNode; tone?: 'grey' | 'red' | 'green' | 'amber' }) => {
  const t = { grey: 'border-line text-mist', red: 'border-cherry/50 bg-cherry/10 text-rose', green: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300', amber: 'border-amber-500/40 bg-amber-500/10 text-amber-300' }[tone];
  return <span className={`inline-block whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium ${t}`}>{children}</span>;
};
export const Simulated = () => <Badge tone="amber">Simulated</Badge>;
export const Empty = ({ children }: { children?: React.ReactNode }) => <p className="py-6 text-center text-sm text-mist">{children ?? 'Nothing to show.'}</p>;
export const Status = ({ error, loading }: { error: string; loading: boolean }) =>
  error ? <p role="alert" className="glass p-4 text-sm text-rose">{error}</p> : loading ? <p className="p-4 text-sm text-mist live">Loading…</p> : null;
export const Row = ({ title, sub, right, href }: { title: React.ReactNode; sub?: React.ReactNode; right?: React.ReactNode; href?: string }) => (
  <li className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-white/5 py-2.5 last:border-0">
    <div className="min-w-0 flex-1 basis-40">{href ? <a href={href} className="block break-words text-sm font-medium hover:text-rose">{title}</a> : <p className="text-sm font-medium">{title}</p>}{sub && <p className="text-xs text-mist">{sub}</p>}</div>
    <div className="flex shrink-0 items-center gap-2">{right}</div>
  </li>
);
export const Select = ({ label, value, onChange, options, all, disabled }: { label: string; value: string; onChange: (v: string) => void; options: readonly (string | [string, string])[]; all?: string; disabled?: boolean }) => (
  <select aria-label={label} className="field" value={value} disabled={disabled} onChange={(e: any) => onChange(e.target.value)}>
    {all !== undefined && <option value="">{all}</option>}
    {options.map(o => { const [v, l] = typeof o === 'string' ? [o, o] : o; return <option key={v} value={v}>{l}</option>; })}
  </select>
);
/** Runs a mutation, shows its error, and blocks double submission. */
export function useAction() {
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true); setError('');
    try { await fn(); return true; } catch (e) { setError((e as Error).message); return false; } finally { setBusy(false); }
  };
  return { run, busy, error: error ? <p role="alert" className="text-sm text-rose">{error}</p> : null };
}
export const formValues = (e: React.FormEvent): Record<string, string> => { e.preventDefault(); return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>; };
