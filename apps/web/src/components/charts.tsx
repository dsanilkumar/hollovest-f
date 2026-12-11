import { useState } from 'react';

export function TrendChart({ data }: { data: { date: string; count: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = window.innerWidth < 640 ? 320 : 600, H = 180, max = Math.max(1, ...data.map(d => d.count));
  const x = (i: number) => 28 + i * (W - 40) / Math.max(1, data.length - 1), y = (v: number) => H - 24 - v / max * (H - 44);
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i)},${y(d.count)}`).join('');
  const day = (s: string) => new Date(s + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const h = hover === null ? null : data[hover];
  return (
    <div>
      <p className="mb-1 h-4 text-xs text-mist">{h ? `${day(h.date)}: ${h.count} lead(s)` : `Last ${data.length} days · ${data.reduce((a, d) => a + d.count, 0)} leads`}</p>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="New leads per day" onMouseLeave={() => setHover(null)}>
        <defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d2294b" stopOpacity=".35" /><stop offset="1" stopColor="#d2294b" stopOpacity="0" /></linearGradient></defs>
        {[0, max].map(v => <g key={v}><line x1="28" x2={W - 12} y1={y(v)} y2={y(v)} stroke="#2b2b32" /><text x="4" y={y(v) + 4} fill="#a4a4ae" fontSize="11">{v}</text></g>)}
        <path d={`${line}L${x(data.length - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill="url(#area)" />
        <path d={line} fill="none" stroke="#ff5c78" strokeWidth="2" strokeLinejoin="round" />
        {data.map((d, i) => <g key={d.date} onMouseEnter={() => setHover(i)}><rect x={x(i) - 20} y="0" width="40" height={H} fill="transparent" /><circle cx={x(i)} cy={y(d.count)} r={hover === i ? 5 : 3} fill="#ff7a90"><title>{`${day(d.date)}: ${d.count}`}</title></circle></g>)}
        {[0, Math.floor(data.length / 2), data.length - 1].map(i => data[i] && <text key={i} x={x(i)} y={H - 6} fill="#a4a4ae" fontSize="11" textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'}>{day(data[i].date)}</text>)}
      </svg>
    </div>
  );
}
export function Bars({ data }: { data: { label: string; value: number; note?: string; href?: string }[] }) {
  const max = Math.max(1, ...data.map(d => d.value));
  return (
    <ul className="space-y-2.5">{data.map(d => (
      <li key={d.label} className="grid grid-cols-[minmax(0,11rem)_1fr_auto] items-center gap-3 text-xs">
        {d.href ? <a className="truncate text-mist hover:text-rose" href={d.href}>{d.label}</a> : <span className="truncate text-mist">{d.label}</span>}
        <span className="h-2 overflow-hidden rounded-full bg-white/5"><span className="block h-full rounded-full bg-gradient-to-r from-cherry/60 to-rose transition-all duration-500" style={{ width: `${d.value / max * 100}%` }} /></span>
        <span className="tabular-nums">{d.value}{d.note && <span className="text-mist"> {d.note}</span>}</span>
      </li>))}
    </ul>
  );
}
