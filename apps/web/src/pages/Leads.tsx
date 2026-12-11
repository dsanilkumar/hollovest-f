import { useState } from 'react';
import { LEAD_STATUSES, SERVICES, SOURCES, type EmployeeView, type Lead, type Property } from '../../../../packages/shared/types';
import { api, inr, useData, when } from '../api';
import { Badge, Card, Empty, Page, Row, Select, Status, formValues, useAction, useCan } from '../components/ui';

const tone = (s: string) => s === 'Converted' ? 'green' : s === 'Admin Assistance Required' || s === 'New' ? 'red' : 'grey';

export function Leads({ initialStatus }: { initialStatus: string }) {
  const [f, setF] = useState({ q: '', status: initialStatus, service: '', source: '', employeeId: '', sort: 'createdAt', order: 'desc' });
  const [adding, setAdding] = useState(false);
  const set = (k: string) => (v: string) => setF(p => ({ ...p, [k]: v }));
  const { data, error } = useData<Lead[]>('/leads?' + new URLSearchParams(f));
  const emps = useData<EmployeeView[]>('/employees').data ?? [];
  const can = useCan(), act = useAction();
  const name = (id: string | null) => emps.find(e => e.id === id)?.name ?? 'Unassigned';
  const create = (e: React.FormEvent) => { const v = formValues(e); act.run(async () => { const l = await api<Lead>('/leads', 'POST', { ...v, budget: Number(v.budget) }); location.hash = `#/leads/${l.id}`; }); };
  return (
    <Page title="Leads & Customers" sub="Fictional demo customers. Search, filter and sort run on the server." action={can('leads:assign') && <button className="btn btn-primary" onClick={() => setAdding(!adding)}>{adding ? 'Close form' : 'New lead'}</button>}>
      {adding && <Card title="Create lead (use fictional details only)"><form onSubmit={create} className="grid gap-3 md:grid-cols-4">
        {[['name','Customer name'],['phone','Phone number'],['email','Email'],['location','Preferred location'],['budget','Budget (₹)'],['requirements','Requirements']].map(([n, p]) => <input key={n} name={n} required placeholder={p} aria-label={p} type={n === 'budget' ? 'number' : 'text'} min="0" className="field" />)}
        <select name="service" aria-label="Service" className="field">{SERVICES.map(s => <option key={s}>{s}</option>)}</select>
        <select name="source" aria-label="Source" className="field">{SOURCES.map(s => <option key={s}>{s}</option>)}</select>
        <button className="btn btn-primary" disabled={act.busy}>Save lead</button></form>{act.error}</Card>}
      <Card>
        <div className="mb-4 grid gap-2 md:grid-cols-4 xl:grid-cols-7">
          <input className="field xl:col-span-2" placeholder="Search name, ID, phone, location…" aria-label="Search leads" value={f.q} onChange={(e: any) => set('q')(e.target.value)} />
          <Select label="Status" all="All statuses" value={f.status} onChange={set('status')} options={LEAD_STATUSES} />
          <Select label="Service filter" all="All services" value={f.service} onChange={set('service')} options={SERVICES} />
          <Select label="Source filter" all="All sources" value={f.source} onChange={set('source')} options={SOURCES} />
          <Select label="Employee filter" all="All owners" value={f.employeeId} onChange={set('employeeId')} options={[['none', 'Unassigned'], ...emps.map(e => [e.id, e.name] as [string, string])]} />
          <Select label="Sort" value={`${f.sort}:${f.order}`} onChange={v => { const [sort, order] = v.split(':'); setF(p => ({ ...p, sort: sort!, order: order! })); }} options={[['createdAt:desc','Newest'],['createdAt:asc','Oldest'],['lastInteraction:desc','Recent interaction'],['budget:desc','Budget high–low'],['budget:asc','Budget low–high'],['name:asc','Name A–Z']]} />
        </div>
        <Status error={error} loading={!data && !error} />
        {data && <><p className="mb-2 text-xs text-mist" data-testid="lead-count">{data.length} lead(s)</p>
          <ul className="md:hidden">{data.map(l => <Row key={l.id} href={`#/leads/${l.id}`} title={l.name} sub={`${l.service} · ${l.location} · ${inr(l.budget)} · ${name(l.employeeId)}`} right={<Badge tone={tone(l.status)}>{l.status}</Badge>} />)}</ul>
          <div className="hidden overflow-x-auto md:block"><table className="w-full min-w-[760px] text-left text-sm">
            <thead className="text-xs text-mist"><tr>{['Lead','Service','Location','Budget','Source','Status','Owner','Last interaction'].map(h => <th key={h} className="px-2 py-2 font-medium">{h}</th>)}</tr></thead>
            <tbody>{data.map(l => <tr key={l.id} className="cursor-pointer border-t border-white/5 hover:bg-white/5" onClick={() => { location.hash = `#/leads/${l.id}`; }}>
              <td className="px-2 py-2.5"><a href={`#/leads/${l.id}`} className="font-medium">{l.name}</a><div className="text-xs text-mist">{l.id}</div></td>
              <td className="px-2">{l.service}</td><td className="px-2 text-mist">{l.location}</td><td className="px-2 tabular-nums">{inr(l.budget)}</td><td className="px-2 text-mist">{l.source}</td>
              <td className="px-2"><Badge tone={tone(l.status)}>{l.status}</Badge></td><td className="px-2">{name(l.employeeId)}</td><td className="px-2 text-xs text-mist">{when(l.lastInteraction)}</td></tr>)}</tbody>
          </table></div>{!data.length && <Empty>No leads match these filters.</Empty>}</>}
      </Card>
    </Page>
  );
}

export function LeadDetail({ id }: { id: string }) {
  const { data: l, error, reload } = useData<Lead>(`/leads/${id}`);
  const emps = useData<EmployeeView[]>('/employees').data ?? [];
  const matches = useData<Property[]>(`/leads/${id}/matches`).data ?? [];
  const can = useCan(), act = useAction();
  const [note, setNote] = useState('');
  if (!l) return <Status error={error} loading />;
  const send = (path: string, method: string, body: unknown) => act.run(async () => { await api(path, method, body); reload(); });
  const facts: [string, string][] = [['Lead ID', l.id], ['Phone', l.phone], ['Email', l.email], ['Requested service', l.service], ['Preferred location', l.location], ['Budget', inr(l.budget)], ...(l.plotSize ? [['Plot size', `${l.plotSize} sq. ft.`] as [string, string]] : []), ['Lead source', l.source], ['Created', when(l.createdAt)], ['Last interaction', when(l.lastInteraction)]];
  return (
    <Page title={l.name} sub={l.requirements} action={<a className="btn" href="#/leads">← All leads</a>}>
      {act.error}
      <div className="grid gap-4 xl:grid-cols-3">
        <Card title="Lead details"><dl className="space-y-2 text-sm">{facts.map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-mist">{k}</dt><dd className="break-all text-right">{v}</dd></div>)}</dl></Card>
        <Card title="Status and assignment"><div className="space-y-3">
          <label className="block text-xs text-mist">Status<Select label="Lead status" value={l.status} disabled={act.busy} onChange={status => send(`/leads/${id}/status`, 'PATCH', { status })} options={LEAD_STATUSES} /></label>
          <label className="block text-xs text-mist">Assigned employee<Select label="Assigned employee" all="Unassigned" value={l.employeeId ?? ''} disabled={act.busy || !can('leads:assign')} onChange={v => send(`/leads/${id}/assign`, 'PATCH', { employeeId: v || null })} options={emps.map(e => [e.id, `${e.name} · ${e.specialization}${e.availability === 'On Leave' ? ' (on leave)' : ''}`] as [string, string])} /></label>
          {!can('leads:assign') && <p className="text-xs text-mist">Only managers and admins can reassign.</p>}
        </div></Card>
        <Card title="Candidate properties" action={<Badge>Rule-based filter, not AI</Badge>}><ul>{matches.map(p => <Row key={p.id} href={`#/properties?q=${p.id}`} title={p.title} sub={`${p.locality} · ${p.size} sq. ft.`} right={<span className="text-sm">{inr(p.price)}</span>} />)}</ul>{!matches.length && <Empty>No listings fit this service, budget and size.</Empty>}</Card>
        <Card title="Customer timeline" className="xl:col-span-2"><ol className="space-y-3 border-l border-line pl-4">{[...l.timeline].reverse().map((t, i) => <li key={i} className="relative"><span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-cherry" /><p className="text-sm">{t.text}</p><p className="text-xs text-mist">{when(t.at)} · {t.by}</p></li>)}</ol></Card>
        <Card title="Notes"><form className="mb-3 space-y-2" onSubmit={async (e: React.FormEvent) => { e.preventDefault(); if (await send(`/leads/${id}/notes`, 'POST', { text: note })) setNote(''); }}>
          <textarea className="field" rows={3} aria-label="New note" placeholder="Add a note" value={note} onChange={(e: any) => setNote(e.target.value)} /><button className="btn btn-primary" disabled={act.busy || !note.trim()}>Add note</button></form>
          <ul>{[...l.notes].reverse().map(n => <Row key={n.id} title={n.text} sub={`${when(n.at)} · ${n.by}`} />)}</ul></Card>
      </div>
    </Page>
  );
}
