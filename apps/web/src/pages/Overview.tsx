import type { Dashboard } from '../../../../packages/shared/types';
import { api, useData, when } from '../api';
import { Badge, Card, Empty, Page, Row, Simulated, Status, useAction, useCan } from '../components/ui';
import { Bars, TrendChart } from '../components/charts';

export function Overview() {
  const { data: d, error, reload } = useData<Dashboard>('/dashboard');
  const act = useAction(), can = useCan();
  if (!d) return <Status error={error} loading />;
  const k = d.kpis;
  const kpis: [string, string | number, string, string][] = [
    ['Total Leads', k.totalLeads, 'All visible leads', '#/leads'], ['New Leads Today', k.newToday, 'Created today (IST)', '#/leads'],
    ['AI Calls Made', k.aiCalls, 'Simulated records', '#/voice'], ['WhatsApp Conversations', k.whatsapp, 'Simulated records', '#/whatsapp'],
    ['Qualified Leads', k.qualified, 'Qualified stage or beyond', '#/leads'], ['Meetings Scheduled', k.meetings, 'Upcoming appointments', '#/appointments'],
    ['Properties Available', k.propertiesAvailable, 'Approved demo listings', '#/properties'], ['Conversion Rate', `${k.conversionRate}%`, 'Converted ÷ total leads', '#/reports'],
  ];
  const patch = (p: string) => act.run(async () => { await api(p, 'PATCH', {}); reload(); });
  return (
    <Page title="Business command centre" sub="Every figure below is calculated from the demonstration dataset.">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {kpis.map(([label, value, hint, href]) => <a key={label} href={href} data-kpi={label} className="glass rise group p-4 transition hover:-translate-y-0.5 hover:border-cherry/50">
          <p className="text-xs text-mist">{label}</p><p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">{value}</p><p className="mt-1 text-[11px] text-mist group-hover:text-rose">{hint}</p></a>)}
      </div>
      {act.error}
      <div className="grid gap-4 xl:grid-cols-3">
        <Card title="Leads trend" className="xl:col-span-2"><TrendChart data={d.trend} /></Card>
        <Card title="Customer acquisition by source"><Bars data={d.acquisition.map(a => ({ label: a.source, value: a.total, note: `(${a.converted} won)` }))} /></Card>
        <Card title="Lead pipeline" className="xl:col-span-2"><Bars data={d.pipeline.map(p => ({ label: p.status, value: p.count, href: `#/leads?status=${encodeURIComponent(p.status)}` }))} /></Card>
        <Card title="Pending admin actions"><ul>{d.actions.map(a => <Row key={a.id} title={a.text} sub={when(a.at)} href={a.leadId ? `#/leads/${a.leadId}` : '#/properties'} right={can('actions:write') && <button className="btn" disabled={act.busy} onClick={() => patch(`/actions/${a.id}`)}>Done</button>} />)}</ul>{!d.actions.length && <Empty>All clear.</Empty>}</Card>
        <Card title="Recent customer enquiries"><ul>{d.recentLeads.map(l => <Row key={l.id} href={`#/leads/${l.id}`} title={l.name} sub={`${l.service} · ${l.location}`} right={<Badge>{l.status}</Badge>} />)}</ul></Card>
        <Card title="Recent AI activities" action={<Simulated />}><ul>{d.activities.map(a => <Row key={a.id} title={a.text} sub={when(a.at)} />)}</ul></Card>
        <Card title="Agent activity overview" action={<Simulated />}><Bars data={d.agents.map(a => ({ label: a.name, value: a.tasksProcessed, href: '#/agents' }))} /></Card>
        <Card title="Upcoming appointments"><ul>{d.appointments.map(a => <Row key={a.id} href={`#/leads/${a.leadId}`} title={a.title} sub={`${when(a.at)} · ${d.names.employees[a.employeeId]}`} right={<Badge>{a.type}</Badge>} />)}</ul>{!d.appointments.length && <Empty />}</Card>
        <Card title="Recent notifications" className="xl:col-span-2"><ul>{d.notifications.map(n => <Row key={n.id} title={n.text} sub={when(n.at)} right={n.read ? <Badge>Read</Badge> : <button className="btn" disabled={act.busy} onClick={() => patch(`/notifications/${n.id}`)}>Mark read</button>} />)}</ul>{!d.notifications.length && <Empty>No notifications for your role.</Empty>}</Card>
      </div>
    </Page>
  );
}
