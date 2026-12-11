import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { PublicUser } from '../../../packages/shared/types';
import { api } from './api';
import { Badge, UserContext, formValues, useAction } from './components/ui';
import { Overview } from './pages/Overview';
import { LeadDetail, Leads } from './pages/Leads';
import { Properties } from './pages/Properties';
import { Appointments, Assignments, Channel, CommandCentre, Employees, FollowUps, ServiceDesk } from './pages/Operations';
import { DocumentIntelligence, Integrations, Reports, Settings } from './pages/System';

const NAV: [string, string, string?][] = [['','Overview'],['agents','AI Command Centre'],['leads','Leads & Customers'],['voice','AI Voice Agent'],['whatsapp','WhatsApp Agent'],['properties','Property Inventory'],['construction','Construction Projects'],['interior','Interior Design'],['architecture','Architecture Services'],['followups','AI Follow-ups'],['employees','Employee Management'],['assignments','Smart Assignments'],['appointments','Appointments'],['documents','Document Intelligence'],['reports','Reports & Analytics','reports:read'],['integrations','Integrations','integrations:read'],['settings','Settings']];

function view(section: string, id: string | undefined, query: URLSearchParams) {
  switch (section) {
    case '': return <Overview />;
    case 'agents': return <CommandCentre />;
    case 'leads': return id ? <LeadDetail key={id} id={id} /> : <Leads key={query.toString()} initialStatus={query.get('status') ?? ''} />;
    case 'voice': return <Channel key="voice" channel="voice" />;
    case 'whatsapp': return <Channel key="whatsapp" channel="whatsapp" />;
    case 'properties': return <Properties key={query.toString()} initialQuery={query.get('q') ?? ''} />;
    case 'construction': return <ServiceDesk key={section} title="Construction Projects" service="Construction" department="Construction" upcoming="Milestones, budgets and site progress" />;
    case 'interior': return <ServiceDesk key={section} title="Interior Design" service="Interior Design" department="Interior Design" upcoming="Design boards and approvals" />;
    case 'architecture': return <ServiceDesk key={section} title="Architecture Services" service="Architecture" department="Architecture" upcoming="Drawing revisions and sanction tracking" />;
    case 'followups': return <FollowUps />;
    case 'employees': return <Employees />;
    case 'assignments': return <Assignments />;
    case 'appointments': return <Appointments />;
    case 'documents': return <DocumentIntelligence />;
    case 'reports': return <Reports />;
    case 'integrations': return <Integrations />;
    case 'settings': return <Settings />;
    default: return <p className="text-mist">Page not found. <a className="text-rose" href="#/">Go to overview</a></p>;
  }
}
function AuthForm({ mode, email, onLogin, onRegistered }: {
  mode: 'login' | 'register'; email: string; onLogin: (u: PublicUser) => void;
  onRegistered: (email: string) => void;
}) {
  const act = useAction();
  const registering = mode === 'register';
  const submit = (e: React.FormEvent) => {
    const v = formValues(e);
    act.run(async () => {
      if (registering) {
        const result = await api<{ email: string }>('/auth/register', 'POST', v);
        onRegistered(result.email);
      } else onLogin(await api<PublicUser>('/auth/login', 'POST', v));
    });
  };
  return (
    <form className="space-y-4" onSubmit={submit}>
      {registering && <div className="grid grid-cols-2 gap-3">
        <label className="space-y-1 text-sm">First name<input className="field" name="firstName" autoComplete="given-name" placeholder="First name" maxLength={80} required /></label>
        <label className="space-y-1 text-sm">Last name<input className="field" name="lastName" autoComplete="family-name" placeholder="Last name" maxLength={80} required /></label>
      </div>}
      <label className="block space-y-1 text-sm">Email<input className="field" name="email" type="email" aria-label="Email" placeholder="Email" autoComplete={registering ? 'email' : 'username'} defaultValue={email} maxLength={254} required /></label>
      {registering && <label className="block space-y-1 text-sm">Phone number<input className="field" name="phone" type="tel" autoComplete="tel" placeholder="+919876543210" maxLength={16} required /></label>}
      <label className="block space-y-1 text-sm">Password<input className="field" name="password" type="password" aria-label="Password" placeholder="Password" autoComplete={registering ? 'new-password' : 'current-password'} minLength={registering ? 12 : undefined} maxLength={200} required /></label>
      {registering && <p className="text-xs text-mist">Use at least 12 characters.</p>}
      {act.error}
      <button className="btn btn-primary w-full" disabled={act.busy}>{act.busy ? (registering ? 'Creating account…' : 'Signing in…') : (registering ? 'Create account' : 'Sign in')}</button>
    </form>
  );
}
function Login({ onLogin }: { onLogin: (u: PublicUser) => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [notice, setNotice] = useState('');
  return (
    <main className="grid min-h-screen place-items-center p-4">
      <section className="glass rise w-full max-w-md space-y-5 p-8">
        <div><h1 className="mt-1 text-2xl font-semibold">Hollo<span className="text-cherry">Vest</span></h1><p className="mt-1 text-sm text-mist">{mode === 'login' ? 'Welcome back. Sign in to your account.' : 'Create your HolloVest account.'}</p></div>
        <p className="text-xs text-mist">Local demo only. All registered accounts can access and modify the shared fictional business data.</p>
        {notice && <p role="status" className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-300">{notice}</p>}
        <AuthForm key={mode} mode={mode} email={email} onLogin={onLogin} onRegistered={v => { setEmail(v); setMode('login'); setNotice('Account created successfully. Sign in with your email and password.'); }} />
        <p className="text-center text-sm text-mist">{mode === 'login' ? 'New to HolloVest? ' : 'Already have an account? '}<button type="button" className="btn text-rose" onClick={() => { setNotice(''); setMode(mode === 'login' ? 'register' : 'login'); }}>{mode === 'login' ? 'Create account' : 'Sign in'}</button></p>
      </section>
    </main>
  );
}
function App() {
  const [user, setUser] = useState<PublicUser | null | undefined>(undefined);
  const [hash, setHash] = useState(location.hash);
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    api<PublicUser>('/auth/me').then(setUser, () => setUser(null));
    const nav = () => { setHash(location.hash); setMenu(false); window.scrollTo(0, 0); };
    const out = () => { api('/auth/logout', 'POST', {}).catch(() => undefined); setUser(null); };
    window.addEventListener('hashchange', nav); window.addEventListener('hc:signout', out);
    return () => { window.removeEventListener('hashchange', nav); window.removeEventListener('hc:signout', out); };
  }, []);
  if (user === undefined) return <p className="p-8 text-mist">Loading…</p>;
  if (!user) return <Login onLogin={u => { location.hash = '#/'; setHash('#/'); setUser(u); }} />;
  const [path = '', qs = ''] = hash.replace(/^#\/?/, '').split('?');
  const [section = '', id] = path.split('/');
  return (
    <UserContext.Provider value={user}>
      <div className="lg:flex">
        <header className="glass sticky top-0 z-20 flex items-center justify-between !rounded-none p-3 lg:hidden"><b>HolloVest</b><button className="btn" aria-expanded={menu} onClick={() => setMenu(!menu)}>Menu</button></header>
        <aside className={`${menu ? 'block' : 'hidden'} border-r border-white/5 bg-coal/80 p-4 lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col`}>
          <div className="mb-5 hidden lg:block"><p className="text-2xl font-semibold tracking-tight">Hollo<span className="text-cherry">Vest</span></p></div>
          <nav aria-label="Main" className="min-h-0 flex-1 space-y-0.5 overflow-y-auto">{NAV.filter(n => !n[2] || user.permissions.includes(n[2])).map(([key, label]) => <a key={key} href={`#/${key}`} aria-current={section === key ? 'page' : undefined} className={`block rounded-lg px-3 py-1.5 text-[13px] transition ${section === key ? 'bg-cherry/15 text-snow shadow-[inset_2px_0_0_#d2294b]' : 'text-mist hover:bg-white/5 hover:text-snow'}`}>{label}</a>)}</nav>
          <div className="mt-4 border-t border-white/5 pt-3"><p className="text-sm">{user.name}</p><p className="mb-2 text-xs text-mist">{user.role === 'CUSTOMER' ? 'Demo user' : user.role}</p><button className="btn w-full" onClick={() => window.dispatchEvent(new Event('hc:signout'))}>Sign out</button></div>
        </aside>
        <main className="min-w-0 flex-1 p-4 lg:p-8"><div className="mb-4 flex justify-end"><Badge tone="amber">Demo environment · simulated data</Badge></div>{view(section, id, new URLSearchParams(qs))}</main>
      </div>
    </UserContext.Provider>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
