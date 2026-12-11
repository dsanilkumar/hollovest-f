import { useContext } from 'react';
import type { Dashboard } from '../../../../packages/shared/types';
import { api, useData } from '../api';
import { Badge, Card, Page, Row, Status, UserContext, formValues, useAction, useCan } from '../components/ui';
import { Bars, TrendChart } from '../components/charts';

export function DocumentIntelligence() {
  return (
    <Page title="Document Intelligence" sub="Upcoming feature: nothing can be uploaded or processed yet." action={<Badge tone="amber">Upcoming</Badge>}>
      <div className="grid gap-4 md:grid-cols-3">{[['Title and deed review','Extract parties, survey numbers and dates.'],['Quotation parsing','Structure construction and interior quotes.'],['Customer KYC','Classify documents with access controls.']].map(([t, d]) => <Card key={t} title={t}><p className="text-sm text-mist">{d}</p><p className="mt-3"><Badge>Not built</Badge></p></Card>)}</div>
    </Page>
  );
}
function download(d: Dashboard) {
  const rows = [['section','label','value'], ...Object.entries(d.kpis).map(([k, v]) => ['kpi', k, v]), ...d.acquisition.map(a => ['source', a.source, a.total]), ...d.pipeline.map(p => ['pipeline', p.status, p.count])];
  const url = URL.createObjectURL(new Blob(['DEMO DATA\n' + rows.map(r => r.join(',')).join('\n')], { type: 'text/csv' }));
  Object.assign(document.createElement('a'), { href: url, download: 'holloconnect-demo-report.csv' }).click(); URL.revokeObjectURL(url);
}
export function Reports() {
  const { data: d, error } = useData<Dashboard>('/dashboard'), can = useCan();
  if (!can('reports:read')) return <Page title="Reports & Analytics" sub="Reports are restricted to managers and admins." />;
  if (!d) return <Status error={error} loading />;
  return (
    <Page title="Reports & Analytics" sub="Calculated from the demonstration dataset." action={<button className="btn btn-primary" onClick={() => download(d)}>Export CSV</button>}>
      <div className="grid gap-4 xl:grid-cols-2"><Card title="Lead trend"><TrendChart data={d.trend} /></Card>
        <Card title="Conversion by source"><Bars data={d.acquisition.map(a => ({ label: a.source, value: a.total ? Math.round(a.converted / a.total * 100) : 0, note: `% (${a.converted}/${a.total})` }))} /></Card>
        <Card title="Pipeline" className="xl:col-span-2"><Bars data={d.pipeline.map(p => ({ label: p.status, value: p.count }))} /></Card></div>
    </Page>
  );
}
export function Integrations() {
  const { data, error } = useData<{ id: string; name: string; category: string; phase: string; reason: string }[]>('/integrations');
  return (
    <Page title="Integrations" sub="No external service is connected. These are adapter placeholders."><Status error={error} loading={!data && !error} />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{data?.map(p => <Card key={p.id} title={p.name} action={<Badge tone="red">Not connected</Badge>}><p className="text-sm text-mist">{p.category} · {p.phase}</p><p className="mt-1 text-xs text-mist">{p.reason}</p></Card>)}</div>
    </Page>
  );
}
export function Settings() {
  const user = useContext(UserContext)!, health = useData<{ storage: string }>('/health'), act = useAction(), can = useCan();
  const out = () => window.dispatchEvent(new Event('hc:signout'));
  const change = (e: React.FormEvent) => { const v = formValues(e); act.run(async () => { await api('/auth/password', 'POST', v); out(); }); };
  return (
    <Page title="Settings">
      <div className="grid gap-4 xl:grid-cols-3">
        <Card title="Your account"><ul><Row title={user.name} sub={user.email} right={<Badge tone="red">{user.role === 'CUSTOMER' ? 'Demo user' : user.role}</Badge>} /></ul><p className="mt-3 text-xs text-mist">Permissions: {user.permissions.join(', ')}</p></Card>
        <Card title="Change password"><form onSubmit={change} className="space-y-2"><input className="field" type="password" name="current" aria-label="Current password" placeholder="Current password" required /><input className="field" type="password" name="next" aria-label="New password" placeholder="New password (12+ characters)" minLength={12} required /><button className="btn btn-primary" disabled={act.busy}>Change and sign out</button></form></Card>
        <Card title="System"><p className="text-sm">Storage: <span className="text-mist">{health.data?.storage ?? '…'}</span></p>{can('system:admin') && <><p className="my-3 text-xs text-mist">Reset restores the original demo records, discarding your changes. Accounts and passwords are kept; a backup is taken first.</p><button className="btn" disabled={act.busy} onClick={() => { if (confirm('Reset all demo data?')) act.run(async () => { await api('/system/reset', 'POST', {}); out(); }); }}>Reset demo data</button></>}</Card>
      </div>{act.error}
    </Page>
  );
}
