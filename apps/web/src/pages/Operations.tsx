import type { Activity, AgentView, Appointment, Communication, EmployeeView, FollowUp, Lead, Service } from '../../../../packages/shared/types';
import { api, inr, useData, when } from '../api';
import { Badge, Card, Empty, Page, Row, Select, Simulated, Status, formValues, useAction, useCan } from '../components/ui';

export function CommandCentre() {
  const { data, error, reload } = useData<{ agents: AgentView[]; activities: Activity[] }>('/agents');
  const can = useCan(), act = useAction();
  if (!data) return <Status error={error} loading />;
  return (
    <Page title="AI Command Centre" sub="Phase 1 has no real AI execution. Statuses and activity are simulated events." action={<Simulated />}>
      {act.error}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{data.agents.map(a => (
        <Card key={a.id}>
          <div className="flex items-start justify-between gap-2"><h2 className="text-sm font-semibold">{a.name}</h2><Badge tone={a.status === 'Simulating' ? 'amber' : 'grey'}>{a.status === 'Simulating' && <span className="live">● </span>}{a.status}</Badge></div>
          <p className="mt-1 text-xs text-mist">{a.responsibility}</p>
          <p className="mt-4 text-3xl font-semibold tabular-nums">{a.tasksProcessed}<span className="ml-2 text-xs font-normal text-mist">simulated tasks</span></p>
          <p className="mt-3 min-h-10 text-xs">{a.recent ?? 'No activity yet'}</p><p className="text-[11px] text-mist">Last active: {when(a.lastActive)}</p>
          {can('agents:simulate') && <button className="btn mt-3 w-full" disabled={act.busy} onClick={() => act.run(async () => { await api(`/agents/${a.id}/simulate`, 'POST', {}); reload(); })}>Generate simulated event</button>}
        </Card>))}</div>
      <Card title="Activity stream" action={<Simulated />}><ul>{data.activities.map(a => <Row key={a.id} title={a.text} sub={when(a.at)} href={a.leadId ? `#/leads/${a.leadId}` : undefined} />)}</ul></Card>
    </Page>
  );
}
function useNames() {
  const leads = useData<Lead[]>('/leads').data ?? [], emps = useData<EmployeeView[]>('/employees').data ?? [];
  return { leads, emps, lead: (id: string) => leads.find(l => l.id === id)?.name ?? id, emp: (id: string | null) => emps.find(e => e.id === id)?.name ?? 'Unassigned' };
}
export function Channel({ channel }: { channel: 'voice' | 'whatsapp' }) {
  const { data, error } = useData<Communication[]>(`/communications?channel=${channel}`), n = useNames();
  const title = channel === 'voice' ? 'AI Voice Agent' : 'WhatsApp Agent';
  return (
    <Page title={title} sub="Upcoming feature. No telephony or WhatsApp provider is connected; nothing is dialled or sent." action={<Badge tone="red">Not connected</Badge>}>
      <Card title={channel === 'voice' ? 'Sample call log' : 'Sample conversations'} action={<Simulated />}><Status error={error} loading={!data && !error} />
        <ul>{data?.map(c => <Row key={c.id} href={`#/leads/${c.leadId}`} title={n.lead(c.leadId)} sub={`${c.summary} · ${when(c.at)}`} right={<Badge>{c.outcome}</Badge>} />)}</ul>{data && !data.length && <Empty />}</Card>
    </Page>
  );
}
export function FollowUps() {
  const { data, error, reload } = useData<FollowUp[]>('/followups'), n = useNames(), act = useAction();
  const create = (e: React.FormEvent) => { const v = formValues(e), form = e.currentTarget; act.run(async () => { await api('/followups', 'POST', { leadId: v.leadId, task: v.task, due: new Date(v.due!).toISOString() }); form.reset(); reload(); }); };
  return (
    <Page title="AI Follow-ups" sub="Manual task tracking. Automated AI follow-up is an upcoming feature; no messages are sent.">
      <Card title="New follow-up"><form onSubmit={create} className="grid gap-2 md:grid-cols-4"><select name="leadId" aria-label="Lead" className="field" required>{n.leads.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</select><input name="task" aria-label="Task" placeholder="Task" className="field" required /><input name="due" aria-label="Due" type="datetime-local" className="field" required /><button className="btn btn-primary" disabled={act.busy}>Add follow-up</button></form>{act.error}</Card>
      <Card title="Tasks"><Status error={error} loading={!data && !error} /><ul>{data?.map(f => <Row key={f.id} href={`#/leads/${f.leadId}`} title={f.task} sub={`${n.lead(f.leadId)} · due ${when(f.due)} · ${n.emp(f.employeeId)}`}
        right={<>{f.done ? <Badge tone="green">Done</Badge> : new Date(f.due) < new Date() && <Badge tone="red">Overdue</Badge>}<button className="btn" disabled={act.busy} onClick={() => act.run(async () => { await api(`/followups/${f.id}`, 'PATCH', { done: !f.done }); reload(); })}>{f.done ? 'Reopen' : 'Complete'}</button></>} />)}</ul></Card>
    </Page>
  );
}
export function Appointments() {
  const { data, error, reload } = useData<Appointment[]>('/appointments'), n = useNames(), act = useAction();
  const create = (e: React.FormEvent) => { const v = formValues(e), form = e.currentTarget; act.run(async () => { await api('/appointments', 'POST', { ...v, at: new Date(v.at!).toISOString() }); form.reset(); reload(); }); };
  return (
    <Page title="Appointments" sub="Stored locally. Calendar sync and customer reminders are not connected.">
      <Card title="Book appointment"><form onSubmit={create} className="grid gap-2 md:grid-cols-3">
        <select name="leadId" aria-label="Customer" className="field">{n.leads.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
        <select name="employeeId" aria-label="Employee" className="field">{n.emps.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        <select name="type" aria-label="Type" className="field"><option>Meeting</option><option>Site Visit</option><option>Consultation</option></select>
        <input name="title" aria-label="Title" placeholder="Title" className="field" required /><input name="at" aria-label="Date and time" type="datetime-local" className="field" required /><button className="btn btn-primary" disabled={act.busy}>Book</button></form>{act.error}</Card>
      <Card title="Schedule"><Status error={error} loading={!data && !error} /><ul>{data?.map(a => <Row key={a.id} href={`#/leads/${a.leadId}`} title={a.title} sub={`${when(a.at)} · ${n.lead(a.leadId)} · ${n.emp(a.employeeId)}`}
        right={a.status === 'Scheduled' ? ['Completed','Cancelled'].map(status => <button key={status} className="btn" disabled={act.busy} onClick={() => act.run(async () => { await api(`/appointments/${a.id}`, 'PATCH', { status }); reload(); })}>{status === 'Completed' ? 'Complete' : 'Cancel'}</button>) : <Badge>{a.status}</Badge>} />)}</ul></Card>
    </Page>
  );
}
export function Employees() {
  const { data, error } = useData<EmployeeView[]>('/employees');
  return (
    <Page title="Employee Management" sub="Fictional employee profiles with live workload from open leads."><Status error={error} loading={!data && !error} />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{data?.map(e => (
        <Card key={e.id}><div className="flex justify-between gap-2"><div><h2 className="text-sm font-semibold">{e.name}</h2><p className="text-xs text-mist">{e.id} · {e.department}</p></div><Badge tone={e.availability === 'Available' ? 'green' : 'amber'}>{e.availability}</Badge></div>
          <p className="mt-2 text-sm">{e.specialization}</p><div className="mt-2 flex flex-wrap gap-1">{e.expertise.map(x => <Badge key={x}>{x}</Badge>)}</div>
          <p className="mt-3 text-xs text-mist">Workload: {e.workload} open of {e.capacity}</p><div className="mt-1 h-2 rounded-full bg-white/5"><div className="h-full rounded-full bg-cherry" style={{ width: `${Math.min(100, e.workload / e.capacity * 100)}%` }} /></div>
          <ul className="mt-3">{e.assignedLeads.map(l => <Row key={l.id} href={`#/leads/${l.id}`} title={l.name} right={<Badge>{l.status}</Badge>} />)}</ul></Card>))}</div>
    </Page>
  );
}
export function Assignments() {
  const leads = useData<Lead[]>('/leads?employeeId=none'), emps = useData<EmployeeView[]>('/employees'), can = useCan(), act = useAction();
  const assign = (id: string, employeeId: string) => act.run(async () => { await api(`/leads/${id}/assign`, 'PATCH', { employeeId }); leads.reload(); emps.reload(); });
  return (
    <Page title="Smart Assignments" sub="Manual assignment works now. Intelligent recommendation is an upcoming feature." action={<Badge tone="amber">Auto-assign: upcoming</Badge>}>
      {act.error}<Card title="Unassigned leads"><Status error={leads.error} loading={!leads.data && !leads.error} /><ul>{leads.data?.map(l => <Row key={l.id} href={`#/leads/${l.id}`} title={l.name} sub={`${l.service} · ${l.location} · ${inr(l.budget)}`}
        right={can('leads:assign') && <Select label={`Assign ${l.name}`} all="Assign to…" value="" onChange={v => v && assign(l.id, v)} options={(emps.data ?? []).filter(e => e.availability !== 'On Leave').map(e => [e.id, `${e.name} (${e.workload}) · ${e.department}`] as [string, string])} />} />)}</ul>{leads.data && !leads.data.length && <Empty>No unassigned leads visible to you.</Empty>}</Card>
    </Page>
  );
}
export function ServiceDesk({ title, service, department, upcoming }: { title: string; service: Service; department: string; upcoming: string }) {
  const leads = useData<Lead[]>(`/leads?service=${encodeURIComponent(service)}`), emps = useData<EmployeeView[]>('/employees');
  return (
    <Page title={title} sub={`Enquiries and specialists are live demo data. ${upcoming} is an upcoming feature.`} action={<Badge tone="amber">Project tracking: upcoming</Badge>}>
      <div className="grid gap-4 xl:grid-cols-3"><Card title={`${service} enquiries`} className="xl:col-span-2"><Status error={leads.error} loading={!leads.data && !leads.error} /><ul>{leads.data?.map(l => <Row key={l.id} href={`#/leads/${l.id}`} title={l.name} sub={l.requirements} right={<><span className="text-xs">{inr(l.budget)}</span><Badge>{l.status}</Badge></>} />)}</ul>{leads.data && !leads.data.length && <Empty />}</Card>
        <Card title="Specialists"><ul>{emps.data?.filter(e => e.department === department).map(e => <Row key={e.id} href="#/employees" title={e.name} sub={e.specialization} right={<Badge>{e.availability}</Badge>} />)}</ul></Card></div>
    </Page>
  );
}
