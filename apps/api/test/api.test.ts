import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Server } from 'node:http';

process.env.LOG_SILENT = '1';
process.env.DEMO_PASSWORD = randomBytes(12).toString('base64url');
const dir = mkdtempSync(join(tmpdir(), 'hc-'));
process.env.DATA_FILE = join(dir, 'db.json');
const { createApp } = await import('../src/app');
const { JsonStore, acquireLock, listBackups, backupDir } = await import('../src/data/store');
const { rotate, usesRetiredPassword } = await import('../src/auth/credentials');
const PW = process.env.DEMO_PASSWORD!;
const { istDay } = await import('../src/modules/dashboard');

const store = new JsonStore();
let server: Server, base = '';
before(async () => { server = createApp(store).listen(0, '127.0.0.1'); await new Promise(r => server.once('listening', r)); base = `http://127.0.0.1:${(server.address() as { port: number }).port}/api`; });
after(() => { server.close(); rmSync(dir, { recursive: true, force: true }); });

async function call(path: string, cookie = '', method = 'GET', body?: unknown, extra: Record<string, string> = {}) {
  const res = await fetch(base + path, { method, headers: { cookie, 'x-requested-with': 'holloconnect', ...(body ? { 'content-type': 'application/json' } : {}), ...extra }, body: typeof body === 'string' ? body : body ? JSON.stringify(body) : undefined });
  const json = await res.json() as { data: any; error: any };
  return { status: res.status, data: json.data, error: json.error, cookie: res.headers.get('set-cookie') ?? '' };
}
const login = async (who: string) => (await call('/auth/login', '', 'POST', { email: `${who}@holloconnect.demo`, password: PW })).cookie.split(';')[0]!;

test('seed meets demo minimums and Rahul Sharma scenario', () => {
  const d = store.data;
  assert.ok(d.leads.length >= 30 && d.properties.length >= 20 && d.employees.length >= 8 && d.activities.length >= 10 && d.appointments.length >= 5 && d.followUps.length > 0);
  assert.ok(d.properties.every(p => p.demo && p.title.startsWith('[DEMO]') && p.description.startsWith('DEMO DATA')));
  const r = d.leads.find(l => l.name === 'Rahul Sharma')!;
  assert.deepEqual([r.location, r.budget, r.service, r.plotSize], ['Hebbal, Bangalore', 5_000_000, 'Land Purchase', 1200]);
});
test('passwords are stored only as scrypt hashes', () => {
  const raw = readFileSync(process.env.DATA_FILE!, 'utf8');
  assert.ok(!raw.includes(PW));
  assert.ok(store.data.users.every(u => u.passwordHash.startsWith('scrypt$')));
});
test('protected routes reject anonymous and forged sessions', async () => {
  for (const p of ['/dashboard', '/leads', '/properties', '/employees', '/agents', '/integrations', '/auth/me']) {
    assert.equal((await call(p)).status, 401, p);
    assert.equal((await call(p, 'hc_session=forged')).status, 401, p);
  }
});
test('login: success, failure, cookie flags, no hash leak, logout', async () => {
  assert.equal((await call('/auth/login', '', 'POST', { email: 'admin@holloconnect.demo', password: 'wrong' })).status, 401);
  const ok = await call('/auth/login', '', 'POST', { email: 'admin@holloconnect.demo', password: PW });
  assert.equal(ok.status, 200); assert.match(ok.cookie, /HttpOnly; SameSite=Strict/); assert.ok(!JSON.stringify(ok.data).includes('scrypt'));
  const c = ok.cookie.split(';')[0]!;
  assert.equal((await call('/auth/me', c)).status, 200);
  await call('/auth/logout', c, 'POST', {});
  assert.equal((await call('/auth/me', c)).status, 401);
});
test('brute force is rate limited', async () => {
  let last = 0;
  for (let i = 0; i < 6; i++) last = (await call('/auth/login', '', 'POST', { email: 'nobody@holloconnect.demo', password: 'x' })).status;
  assert.equal(last, 429);
});
test('CSRF header, origin, JSON and validation errors', async () => {
  const c = await login('admin');
  assert.equal((await call('/leads/L-1001/status', c, 'PATCH', { status: 'Lost' }, { 'x-requested-with': 'other' })).status, 403);
  assert.equal((await call('/leads/L-1001/status', c, 'PATCH', { status: 'Lost' }, { origin: 'http://evil.example' })).status, 403);
  assert.equal((await call('/leads/L-1001/notes', c, 'POST', '{bad')).status, 400);
  const v = await call('/leads/L-1001/status', c, 'PATCH', { status: 'Nope' });
  assert.equal(v.status, 400); assert.equal(v.error.code, 'VALIDATION_ERROR');
  assert.equal((await call('/leads?sort=password', c)).status, 400);
  assert.equal((await call('/missing', c)).status, 404);
});
test('dashboard KPIs equal independent calculations', async () => {
  const c = await login('admin'), k = (await call('/dashboard', c)).data, d = store.data, today = istDay(new Date());
  assert.deepEqual(k.kpis, {
    totalLeads: d.leads.length, newToday: d.leads.filter(l => istDay(l.createdAt) === today).length,
    aiCalls: d.communications.filter(x => x.channel === 'voice').length, whatsapp: d.communications.filter(x => x.channel === 'whatsapp').length,
    qualified: d.leads.filter(l => ['Qualified','Property Matching','Meeting Scheduled','Negotiation','Converted'].includes(l.status)).length,
    meetings: d.appointments.filter(a => a.status === 'Scheduled' && Date.parse(a.at) >= Date.now()).length,
    propertiesAvailable: d.properties.filter(p => p.availability === 'Available' && p.approval === 'Approved').length,
    conversionRate: Math.round(d.leads.filter(l => l.status === 'Converted').length / d.leads.length * 1000) / 10,
  });
  assert.equal(k.pipeline.reduce((a: number, x: any) => a + x.count, 0), d.leads.length);
  assert.equal(k.acquisition.reduce((a: number, x: any) => a + x.total, 0), d.leads.length);
});
test('lead search, filters and sorting', async () => {
  const c = await login('admin'), get = async (q: string) => (await call('/leads?' + q, c)).data as any[];
  assert.deepEqual((await get('q=rahul')).map(l => l.id), ['L-1001']);
  assert.ok((await get('status=Qualified')).every(l => l.status === 'Qualified'));
  assert.ok((await get('service=Construction&source=Referral')).every(l => l.service === 'Construction' && l.source === 'Referral'));
  assert.ok((await get('employeeId=none')).every(l => l.employeeId === null));
  const b = (await get('sort=budget&order=asc')).map(l => l.budget);
  assert.deepEqual(b, [...b].sort((x, y) => x - y));
  assert.equal((await get('q=zzzzzz')).length, 0);
});
test('lead updates persist with timeline; dashboard reacts', async () => {
  const c = await login('admin'), before = (await call('/dashboard', c)).data.kpis.conversionRate;
  await call('/leads/L-1001/status', c, 'PATCH', { status: 'Converted' });
  await call('/leads/L-1001/assign', c, 'PATCH', { employeeId: 'EMP-008' });
  await call('/leads/L-1001/notes', c, 'POST', { text: 'Test note' });
  const l = new JsonStore().data.leads.find(x => x.id === 'L-1001')!;
  assert.equal(l.status, 'Converted'); assert.equal(l.employeeId, 'EMP-008'); assert.equal(l.notes.at(-1)!.text, 'Test note');
  assert.ok(l.timeline.some(t => t.type === 'assignment'));
  assert.ok((await call('/dashboard', c)).data.kpis.conversionRate > before);
  assert.equal((await call('/leads/L-1001/assign', c, 'PATCH', { employeeId: 'EMP-006' })).status, 409);
  const n = await call('/leads', c, 'POST', { name: 'Test Person', phone: '+91 00000 99999', email: 't@example.com', service: 'Construction', location: 'Hebbal', budget: 100, requirements: 'x', source: 'Website' });
  assert.equal(n.data.id, 'L-1033');
});
test('property search and filters', async () => {
  const c = await login('admin'), get = async (q: string) => (await call('/properties?' + q, c)).data as any[];
  const r = await get('locality=Hebbal&category=Apartment'); assert.ok(r.length && r.every(p => p.locality === 'Hebbal' && p.category === 'Apartment'));
  assert.ok((await get('minPrice=5000000&maxPrice=8000000')).every(p => p.price >= 5e6 && p.price <= 8e6));
  assert.ok((await get('minSize=1000&maxSize=1300')).every(p => p.size >= 1000 && p.size <= 1300));
  assert.equal((await get('minPrice=&q=')).length, store.data.properties.length);
  const m = (await call('/leads/L-1001/matches', c)).data;
  assert.ok(m.length && m.every((p: any) => p.category === 'Residential land' && p.price <= 5_500_000));
});
test('employee role is restricted server-side', async () => {
  const c = await login('sales');
  const leads = (await call('/leads', c)).data as any[];
  assert.ok(leads.length && leads.every(l => l.employeeId === 'EMP-007'));
  const other = store.data.leads.find(l => l.employeeId !== 'EMP-007')!;
  assert.equal((await call(`/leads/${other.id}`, c)).status, 404);
  assert.equal((await call(`/leads/${leads[0].id}/assign`, c, 'PATCH', { employeeId: null })).status, 403);
  assert.equal((await call('/integrations', c)).status, 403);
  assert.equal((await call('/system/reset', c, 'POST', {})).status, 403);
  assert.ok((await call('/properties', c)).data.every((p: any) => !p.seller));
  const dash = (await call('/dashboard', c)).data; assert.equal(dash.kpis.totalLeads, leads.length);
});
test('appointments, follow-ups, simulation, integrations', async () => {
  const c = await login('manager'), at = new Date(Date.now() + 30 * 864e5).toISOString();
  const body = { leadId: 'L-1002', employeeId: 'EMP-003', title: 'T', type: 'Meeting', at };
  const a = await call('/appointments', c, 'POST', body); assert.equal(a.status, 200);
  assert.equal((await call('/appointments', c, 'POST', body)).status, 409);
  assert.equal((await call(`/appointments/${a.data.id}`, c, 'PATCH', { status: 'Completed' })).data.status, 'Completed');
  assert.equal((await call('/followups', c, 'POST', { leadId: 'L-1002', task: 'x', due: '2000-01-01T00:00:00.000Z' })).status, 400);
  assert.equal((await call('/followups/F-1', c, 'PATCH', { done: true })).data.done, true);
  assert.equal((await call('/agents/voice/simulate', c, 'POST', {})).data.simulated, true);
  assert.ok((await call('/integrations', c)).data.every((p: any) => p.connected === false));
});

test('regression: malformed request target does not crash the API', async () => {
  const port = (server.address() as { port: number }).port;
  for (const path of ['//', '//[', '/%']) {
    const status = await new Promise<number>((ok, fail) => request({ host: '127.0.0.1', port, path }, r => { r.resume(); ok(r.statusCode!); }).on('error', fail).end());
    assert.ok(status >= 400 && status < 500, path);
  }
  assert.equal((await call('/health')).status, 200);
});
test('regression: 127.0.0.1 origin accepted; null amounts, closed or on-leave appointments rejected', async () => {
  const c = await login('manager');
  assert.equal((await call('/followups/F-2', c, 'PATCH', { done: true }, { origin: 'http://127.0.0.1:3000' })).status, 200);
  assert.equal((await call('/leads', c, 'POST', { name: 'A', phone: '+91 00000 00000', email: 'a@b.co', service: 'Construction', location: 'x', budget: null, requirements: 'x', source: 'Website' })).status, 400);
  await call('/appointments/AP-2', c, 'PATCH', { status: 'Completed' });
  assert.equal((await call('/appointments/AP-2', c, 'PATCH', { status: 'Cancelled' })).status, 409);
  assert.equal((await call('/appointments', c, 'POST', { leadId: 'L-1002', employeeId: 'EMP-006', title: 't', type: 'Meeting', at: new Date(Date.now() + 99 * 864e5).toISOString() })).status, 409);
});
test('audit log records security events without secrets', async () => {
  await login('admin');
  const raw = readFileSync(join(dir, 'audit.log'), 'utf8');
  assert.match(raw, /"event":"POST \/api\/auth\/login","actor":"admin@holloconnect.demo"/);
  assert.match(raw, /"status":401/);
  assert.ok(!raw.includes(PW) && !raw.includes('scrypt') && !raw.includes('hc_session'));
});
test('failed disk write rolls memory back', () => {
  const before = store.data.leads.length;
  assert.throws(() => store.transaction(() => { store.data.leads.pop(); throw new Error('disk full'); }));
  assert.equal(store.data.leads.length, before);
});
test('reset keeps passwords and takes a backup', async () => {
  const c = await login('admin'), hashes = store.data.users.map(u => u.passwordHash), n = listBackups(store.file).length;
  assert.equal((await call('/system/reset', c, 'POST', {})).status, 200);
  assert.deepEqual(store.data.users.map(u => u.passwordHash), hashes);
  assert.ok(listBackups(store.file).length > n);
  assert.equal((await call('/auth/me', c)).status, 401);
});
test('password change is validated, ends sessions and survives restart', async () => {
  const c = await login('manager');
  assert.equal((await call('/auth/password', c, 'POST', { current: PW, next: 'Demo@Hollo2026' })).status, 400);
  assert.equal((await call('/auth/password', c, 'POST', { current: PW, next: 'a-much-longer-secret' })).status, 200);
  assert.equal((await call('/auth/me', c)).status, 401);
  assert.equal((await call('/auth/login', '', 'POST', { email: 'manager@holloconnect.demo', password: 'a-much-longer-secret' })).status, 200);
  const users = new JsonStore().data.users;
  rotate(users); assert.ok(!usesRetiredPassword(users));
});
test('corrupt or missing data file is never silently replaced; second writer is locked out', () => {
  const file = join(dir, 'other.json'), s = new JsonStore(file);
  s.reset();
  writeFileSync(file, '{"trunc');
  assert.throws(() => new JsonStore(file), /corrupt/);
  assert.equal(readFileSync(file, 'utf8'), '{"trunc');
  unlinkSync(file);
  assert.throws(() => new JsonStore(file), /backups exist/);
  writeFileSync(file, readFileSync(join(backupDir(file), listBackups(file).at(-1)!)));
  assert.equal(new JsonStore(file).data.leads.length, 32);
  const release = acquireLock(file);
  assert.throws(() => acquireLock(file), /in use/);
  release(); acquireLock(file)();
});
test('login throttling limits spraying across many accounts', async () => {
  const statuses: number[] = [];
  for (let i = 0; i < 25; i++) statuses.push((await call('/auth/login', '', 'POST', { email: `u${i}@x.com`, password: 'x' }, { 'x-forwarded-for': '203.0.113.7' })).status);
  assert.equal(statuses.at(-1), 429);
  assert.equal((await call('/auth/login', '', 'POST', { email: 'admin@holloconnect.demo', password: PW }, { 'x-forwarded-for': '203.0.113.8' })).status, 200);
});

test('public registration persists an account with full local demo access and permits separate sign-in', async () => {
  const password = randomBytes(16).toString('base64url');
  const body = { firstName: 'Demo', lastName: 'Customer', email: 'new.customer@example.test', phone: '+919876543210', password };
  const extra = { 'x-forwarded-for': '203.0.113.11' };
  assert.equal((await call('/auth/register', '', 'POST', { ...body, role: 'ADMIN' }, extra)).status, 400);
  assert.equal((await call('/auth/register', '', 'POST', { ...body, phone: 'bad' }, extra)).status, 400);
  assert.equal((await call('/auth/register', '', 'POST', { ...body, password: 'short' }, extra)).status, 400);
  assert.equal((await call('/auth/register', '', 'POST', { ...body, email: 'admin@holloconnect.demo' }, extra)).status, 409);
  const result = await call('/auth/register', '', 'POST', body, extra);
  assert.equal(result.status, 200);
  assert.deepEqual(result.data, { email: body.email });
  assert.equal(result.cookie, '');
  assert.equal((await call('/auth/register', '', 'POST', { ...body, email: body.email.toUpperCase() }, extra)).status, 409);
  const persisted = new JsonStore().data.users.find(u => u.email === body.email)!;
  assert.equal(persisted.role, 'CUSTOMER');
  assert.equal(persisted.phone, body.phone);
  assert.equal(persisted.firstName, body.firstName);
  assert.equal(persisted.lastName, body.lastName);
  assert.ok(persisted.passwordHash.startsWith('scrypt$'));
  assert.ok(!readFileSync(process.env.DATA_FILE!, 'utf8').includes(password));
  const loginResult = await call('/auth/login', '', 'POST', { email: body.email.toUpperCase(), password }, extra);
  assert.equal(loginResult.status, 200);
  assert.equal(loginResult.data.role, 'CUSTOMER');
  const admin = await login('admin');
  assert.deepEqual(loginResult.data.permissions, (await call('/auth/me', admin)).data.permissions);
  assert.ok(!('passwordHash' in loginResult.data));
  const cookie = loginResult.cookie.split(';')[0]!;
  assert.equal((await call('/auth/me', cookie)).data.email, body.email);
  for (const p of ['/dashboard', '/leads', '/properties', '/employees', '/agents', '/appointments', '/followups', '/integrations', '/communications?channel=voice', '/communications?channel=whatsapp']) assert.equal((await call(p, cookie)).status, 200, p);
  assert.equal((await call('/dashboard', cookie)).data.kpis.totalLeads, store.data.leads.length);
  assert.equal((await call('/leads/L-1001/notes', cookie, 'POST', { text: 'Demo account test' })).status, 200);
  const copy = structuredClone(store.data.users);
  rotate(copy);
  assert.equal(copy.find(u => u.id === persisted.id)?.passwordHash, persisted.passwordHash);
  await call('/auth/logout', cookie, 'POST', {});
  assert.equal((await call('/auth/me', cookie)).status, 401);
  const again = await call('/auth/login', '', 'POST', { email: body.email, password }, extra);
  assert.equal(again.status, 200);
  const secondCookie = again.cookie.split(';')[0]!;
  assert.equal((await call('/system/reset', secondCookie, 'POST', {})).status, 200);
  assert.equal(new JsonStore().data.users.find(u => u.id === persisted.id)?.passwordHash, persisted.passwordHash);
});
