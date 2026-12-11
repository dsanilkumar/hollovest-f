import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { APPROVAL, AVAILABILITY, CATEGORIES, LEAD_STATUSES, SERVICES, SOURCES, type Lead, type Property, type EmployeeView, type User } from '../../../../packages/shared/types';
import { ApiError, clientIp, parse, type Route } from '../core/http';
import { can, publicUser } from '../auth/rbac';
import { hashPassword, verifyPassword } from '../auth/password';
import { COOKIE, cookieHeader, createSession, destroySession, destroyUserSessions, readToken } from '../auth/sessions';
import { config, RETIRED_PASSWORD } from '../core/config';
import { createThrottle } from '../auth/throttle';
import type { Store } from '../data/store';
import { providers } from '../adapters/providers';
import { agentViews, dashboard } from './dashboard';
import { findLead, need, newId, touch, visibleLeads } from './shared';

const text = (max = 200) => z.string().trim().min(1).max(max);
const num = z.coerce.number().finite().nonnegative();
const amount = z.number().finite().nonnegative().max(1e12);
const opt = <T extends z.ZodTypeAny>(s: T) => z.preprocess(v => v === '' ? undefined : v, s.optional());
const leadQuery = z.object({
  q: opt(text()), status: opt(z.enum(LEAD_STATUSES)), service: opt(z.enum(SERVICES)), source: opt(z.enum(SOURCES)), employeeId: opt(text()),
  sort: opt(z.enum(['createdAt','lastInteraction','name','budget'])), order: opt(z.enum(['asc','desc'])),
});
const leadBody = z.object({
  name: text(80), phone: z.string().regex(/^\+?[0-9 ]{8,18}$/, 'Enter a valid phone number'), email: z.string().email(),
  service: z.enum(SERVICES), location: text(100), budget: amount, requirements: text(1000), source: z.enum(SOURCES),
}).strict();
const propQuery = z.object({
  q: opt(text()), locality: opt(text()), category: opt(z.enum(CATEGORIES)), availability: opt(z.enum(AVAILABILITY)),
  minPrice: opt(num), maxPrice: opt(num), minSize: opt(num), maxSize: opt(num),
});
const propBody = z.object({
  title: text(120), category: z.enum(CATEGORIES), locality: text(80), size: amount.refine(v => v > 0, 'Must be positive'), price: amount.refine(v => v > 0, 'Must be positive'), description: text(800),
  sellerName: text(80), sellerContact: text(100), amenities: z.array(text(40)).max(15),
}).strict();
const future = z.string().datetime().refine(v => new Date(v) > new Date(), 'Must be in the future');

export function filterLeads(leads: Lead[], raw: unknown): Lead[] {
  const f = parse(leadQuery, raw), q = f.q?.toLowerCase();
  const key = f.sort ?? 'createdAt', dir = (f.order ?? 'desc') === 'asc' ? 1 : -1;
  return leads.filter(l =>
    (!q || [l.id, l.name, l.phone, l.email, l.location, l.requirements].some(v => v.toLowerCase().includes(q))) &&
    (!f.status || l.status === f.status) && (!f.service || l.service === f.service) && (!f.source || l.source === f.source) &&
    (!f.employeeId || (f.employeeId === 'none' ? !l.employeeId : l.employeeId === f.employeeId)),
  ).sort((a, b) => dir * (key === 'budget' ? a.budget - b.budget : a[key].localeCompare(b[key])));
}
export function filterProperties(list: Property[], raw: unknown): Property[] {
  const f = parse(propQuery, raw), q = f.q?.toLowerCase();
  return list.filter(p =>
    (!q || [p.id, p.title, p.locality, p.description].some(v => v.toLowerCase().includes(q))) &&
    (!f.locality || p.locality === f.locality) && (!f.category || p.category === f.category) && (!f.availability || p.availability === f.availability) &&
    (f.minPrice === undefined || p.price >= f.minPrice) && (f.maxPrice === undefined || p.price <= f.maxPrice) &&
    (f.minSize === undefined || p.size >= f.minSize) && (f.maxSize === undefined || p.size <= f.maxSize));
}

export function buildRoutes(s: Store): Route[] {
  const throttle = createThrottle();
  const registrationThrottle = createThrottle();
  const dummy = hashPassword('timing-equaliser');
  const hideSeller = (p: Property, u: User): Property => { if (can(u, 'sellers:read')) return p; const { seller: _s, ...rest } = p; return rest; };
  const saved = <T>(v: T): T => { s.save(); return v; };
  const r = (method: string, path: string, permission: string | null, handler: Route['handler']): Route => ({ method, path: '/api' + path, permission, handler });

  return [
    { method: 'GET', path: '/api/health', permission: null, public: true, handler: () => ({ status: 'ok', storage: s.mode, postgresConnected: false }) },
    { method: 'POST', path: '/api/auth/register', permission: null, public: true, handler: c => {
      const key = `register|${clientIp(c.req)}`;
      registrationThrottle.check([[key, 10]]);
      registrationThrottle.fail([key]);
      const b = parse(z.object({
        firstName: text(80), lastName: text(80),
        email: z.string().trim().email('Enter a valid email address').max(254),
        phone: z.string().trim().regex(/^\+?[0-9]{8,15}$/, 'Enter 8–15 digits, optionally with a country code'),
        password: z.string().min(12, 'Use at least 12 characters').max(200)
          .refine(v => v === v.trim(), 'Password must not start or end with whitespace')
          .refine(v => v !== RETIRED_PASSWORD, 'Choose a different password'),
      }).strict(), c.body);
      const email = b.email.toLowerCase();
      if (s.data.users.some(u => u.email.toLowerCase() === email)) {
        throw new ApiError(409, 'EMAIL_EXISTS', 'This email is already registered. Please sign in.');
      }
      const user: User = {
        id: `U-${randomUUID()}`, email, name: `${b.firstName} ${b.lastName}`,
        firstName: b.firstName, lastName: b.lastName, phone: b.phone,
        role: 'CUSTOMER', employeeId: null, passwordHash: hashPassword(b.password),
      };
      s.data.users.push(user);
      return saved({ email: user.email });
    } },
    { method: 'POST', path: '/api/auth/login', permission: null, public: true, handler: c => {
      const b = parse(z.object({ email: z.string().trim().email(), password: text(200) }), c.body);
      const ip = clientIp(c.req), pair = `${ip}|${b.email.toLowerCase()}`;
      throttle.check([[pair, 5], [ip, 20]]);
      const user = s.data.users.find(u => u.email === b.email.toLowerCase());
      if (!verifyPassword(b.password, user?.passwordHash ?? dummy) || !user) {
        throttle.fail([pair, ip]); throw new ApiError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password');
      }
      throttle.clear(pair);
      destroySession(readToken(c.req.headers.cookie));
      c.setCookie(cookieHeader(createSession(user.id), config.sessionHours * 3600));
      return publicUser(user);
    } },
    { method: 'POST', path: '/api/auth/logout', permission: null, public: true, handler: c => { destroySession(readToken(c.req.headers.cookie)); c.setCookie(`${COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`); return { ok: true }; } },
    r('GET', '/auth/me', null, c => publicUser(c.user)),
    r('POST', '/auth/password', null, c => {
      const b = parse(z.object({ current: text(), next: z.string().min(12, 'At least 12 characters').max(200).refine(v => v !== RETIRED_PASSWORD, 'This password is retired') }), c.body);
      const key = `password|${c.user.id}`;
      throttle.check([[key, 5]]);
      if (!verifyPassword(b.current, c.user.passwordHash)) { throttle.fail([key]); throw new ApiError(400, 'WRONG_PASSWORD', 'Current password is incorrect'); }
      c.user.passwordHash = hashPassword(b.next); destroyUserSessions(c.user.id); return saved({ ok: true });
    }),
    r('GET', '/dashboard', 'dashboard:read', c => dashboard(s, c.user)),

    r('GET', '/leads', 'leads:read', c => filterLeads(visibleLeads(s, c.user), Object.fromEntries(c.query))),
    r('GET', '/leads/:id', 'leads:read', c => findLead(s, c.user, c.params.id!)),
    r('POST', '/leads', 'leads:assign', c => {
      const b = parse(leadBody, c.body), at = new Date().toISOString();
      const id = `L-${Math.max(1000, ...s.data.leads.map(l => Number(l.id.slice(2)))) + 1}`;
      const l: Lead = { ...b, id, status: 'New', employeeId: null, createdAt: at, lastInteraction: at, notes: [], timeline: [{ at, type: 'created', text: 'Lead created manually', by: c.user.name }] };
      s.data.leads.push(l); return saved(l);
    }),
    r('PATCH', '/leads/:id/status', 'leads:write', c => {
      const l = findLead(s, c.user, c.params.id!), { status } = parse(z.object({ status: z.enum(LEAD_STATUSES) }), c.body);
      if (status !== l.status) { touch(l, c.user, 'status', `Status changed from ${l.status} to ${status}`); l.status = status; }
      return saved(l);
    }),
    r('PATCH', '/leads/:id/assign', 'leads:assign', c => {
      const l = findLead(s, c.user, c.params.id!), { employeeId } = parse(z.object({ employeeId: text().nullable() }), c.body);
      const e = employeeId ? need(s.data.employees, employeeId, 'Employee') : null;
      if (e?.availability === 'On Leave') throw new ApiError(409, 'EMPLOYEE_UNAVAILABLE', `${e.name} is on leave`);
      l.employeeId = employeeId; touch(l, c.user, 'assignment', e ? `Assigned to ${e.name}` : 'Assignment removed'); return saved(l);
    }),
    r('POST', '/leads/:id/notes', 'leads:write', c => {
      const l = findLead(s, c.user, c.params.id!), b = parse(z.object({ text: text(1000) }), c.body);
      l.notes.push({ id: newId('N'), at: new Date().toISOString(), by: c.user.name, text: b.text }); touch(l, c.user, 'note', 'Note added'); return saved(l);
    }),
    r('GET', '/leads/:id/matches', 'properties:read', c => {
      const l = findLead(s, c.user, c.params.id!);
      const cats: Record<string, string[]> = { 'Land Purchase': ['Residential land'], 'Residential Property': ['Apartment','Villa','Independent house'], 'Commercial Property': ['Commercial property','Commercial land'] };
      const area = l.location.split(',')[0]!;
      return s.data.properties.filter(p => (cats[l.service] ?? []).includes(p.category) && p.availability === 'Available' && p.approval === 'Approved' && p.price <= l.budget * 1.1 && (!l.plotSize || Math.abs(p.size - l.plotSize) <= l.plotSize * 0.25))
        .sort((a, b) => Number(b.locality === area) - Number(a.locality === area) || a.price - b.price).slice(0, 5).map(p => hideSeller(p, c.user));
    }),

    r('GET', '/properties', 'properties:read', c => filterProperties(s.data.properties, Object.fromEntries(c.query)).map(p => hideSeller(p, c.user))),
    r('POST', '/properties', 'properties:write', c => {
      const { sellerName, sellerContact, title, ...b } = parse(propBody, c.body);
      const p: Property = { ...b, id: newId('P'), title: `[DEMO] ${title.replace(/^\[DEMO\]\s*/, '')}`, location: 'Bangalore', seller: { name: sellerName, contact: sellerContact }, availability: 'Available', approval: 'Pending Review', images: ['Exterior'], demo: true };
      s.data.properties.push(p); return saved(p);
    }),
    r('PATCH', '/properties/:id', 'properties:write', c => {
      const p = need(s.data.properties, c.params.id!, 'Property');
      Object.assign(p, parse(z.object({ availability: z.enum(AVAILABILITY).optional(), approval: z.enum(APPROVAL).optional() }).strict(), c.body)); return saved(p);
    }),

    r('GET', '/employees', 'employees:read', c => s.data.employees.map((e): EmployeeView => {
      const assigned = visibleLeads(s, c.user).filter(l => l.employeeId === e.id);
      const open = s.data.leads.filter(l => l.employeeId === e.id && l.status !== 'Converted' && l.status !== 'Lost').length;
      return { ...e, workload: open, assignedLeads: assigned.map(l => ({ id: l.id, name: l.name, status: l.status })) };
    })),

    r('GET', '/agents', 'agents:read', c => {
      const ids = can(c.user, 'leads:all') ? undefined : new Set(visibleLeads(s, c.user).map(l => l.id));
      return { agents: agentViews(s, ids), activities: s.data.activities.filter(a => !ids || (a.leadId && ids.has(a.leadId))).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 30) };
    }),
    r('POST', '/agents/:id/simulate', 'agents:simulate', c => {
      const a = need(s.data.agents, c.params.id!, 'Agent'), l = s.data.leads[Math.floor(Math.random() * s.data.leads.length)]!;
      const ev = { id: newId('AC'), at: new Date().toISOString(), agentId: a.id, text: `${a.name} processed a sample task for ${l.name}`, leadId: l.id, simulated: true as const };
      s.data.activities.push(ev); return saved(ev);
    }),
    r('GET', '/communications', 'comms:read', c => {
      const { channel } = parse(z.object({ channel: z.enum(['voice','whatsapp']) }), Object.fromEntries(c.query));
      const ids = new Set(visibleLeads(s, c.user).map(l => l.id));
      return s.data.communications.filter(x => x.channel === channel && ids.has(x.leadId)).sort((a, b) => b.at.localeCompare(a.at));
    }),

    r('GET', '/appointments', 'appointments:read', c => { const ids = new Set(visibleLeads(s, c.user).map(l => l.id)); return s.data.appointments.filter(a => ids.has(a.leadId)).sort((a, b) => a.at.localeCompare(b.at)); }),
    r('POST', '/appointments', 'appointments:write', c => {
      const b = parse(z.object({ leadId: text(), employeeId: text(), title: text(120), type: z.enum(['Meeting','Site Visit','Consultation']), at: future }).strict(), c.body);
      const l = findLead(s, c.user, b.leadId), e = need(s.data.employees, b.employeeId, 'Employee');
      if (e.availability === 'On Leave') throw new ApiError(409, 'EMPLOYEE_UNAVAILABLE', `${e.name} is on leave`);
      if (!can(c.user, 'leads:all') && b.employeeId !== c.user.employeeId) throw new ApiError(403, 'FORBIDDEN', 'You can only book appointments for yourself');
      if (s.data.appointments.some(a => a.employeeId === b.employeeId && a.status === 'Scheduled' && Math.abs(Date.parse(a.at) - Date.parse(b.at)) < 36e5)) throw new ApiError(409, 'CONFLICT', 'That employee already has an appointment within an hour of this time');
      const a = { ...b, id: newId('AP'), status: 'Scheduled' as const };
      s.data.appointments.push(a); touch(l, c.user, 'appointment', `${b.type} booked: ${b.title}`); return saved(a);
    }),
    r('PATCH', '/appointments/:id', 'appointments:write', c => {
      const a = need(s.data.appointments, c.params.id!, 'Appointment'), l = findLead(s, c.user, a.leadId);
      if (a.status !== 'Scheduled') throw new ApiError(409, 'ALREADY_CLOSED', `This appointment is already ${a.status.toLowerCase()}`);
      a.status = parse(z.object({ status: z.enum(['Completed','Cancelled']) }), c.body).status; touch(l, c.user, 'appointment', `${a.title}: ${a.status}`); return saved(a);
    }),
    r('GET', '/followups', 'followups:read', c => { const ids = new Set(visibleLeads(s, c.user).map(l => l.id)); return s.data.followUps.filter(f => ids.has(f.leadId)).sort((a, b) => a.due.localeCompare(b.due)); }),
    r('POST', '/followups', 'followups:write', c => {
      const b = parse(z.object({ leadId: text(), task: text(200), due: future }).strict(), c.body), l = findLead(s, c.user, b.leadId);
      const f = { ...b, id: newId('F'), employeeId: l.employeeId, done: false };
      s.data.followUps.push(f); touch(l, c.user, 'followup', `Follow-up created: ${b.task}`); return saved(f);
    }),
    r('PATCH', '/followups/:id', 'followups:write', c => {
      const f = need(s.data.followUps, c.params.id!, 'Follow-up'), l = findLead(s, c.user, f.leadId);
      f.done = parse(z.object({ done: z.boolean() }), c.body).done; touch(l, c.user, 'followup', `${f.task}: ${f.done ? 'completed' : 'reopened'}`); return saved(f);
    }),
    r('PATCH', '/actions/:id', 'actions:write', c => { const a = need(s.data.actions, c.params.id!, 'Action'); a.done = true; return saved(a); }),
    r('PATCH', '/notifications/:id', 'actions:write', c => { const n = need(s.data.notifications, c.params.id!, 'Notification'); n.read = true; return saved(n); }),
    r('GET', '/integrations', 'integrations:read', () => providers.map(p => ({ id: p.id, name: p.name, category: p.category, phase: p.phase, ...p.status() }))),
    r('POST', '/system/reset', 'system:admin', c => { const id = c.user.id; s.reset(); destroyUserSessions(id); return { ok: true }; }),
  ];
}
