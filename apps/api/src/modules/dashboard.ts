import type { AgentView, Dashboard, User, LeadStatus } from '../../../../packages/shared/types';
import { LEAD_STATUSES, SOURCES } from '../../../../packages/shared/types';
import { can } from '../auth/rbac';
import type { Store } from '../data/store';
import { visibleLeads } from './shared';

export const istDay = (d: string | Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(d));
const QUALIFIED: LeadStatus[] = ['Qualified','Property Matching','Meeting Scheduled','Negotiation','Converted'];

export function agentViews(s: Store, leadIds?: Set<string>): AgentView[] {
  return s.data.agents.map(a => {
    const mine = s.data.activities.filter(x => x.agentId === a.id && (!leadIds || (x.leadId && leadIds.has(x.leadId)))).sort((x, y) => y.at.localeCompare(x.at));
    return { ...a, tasksProcessed: mine.length, lastActive: mine[0]?.at ?? null, recent: mine[0]?.text ?? null };
  });
}
export function dashboard(s: Store, u: User, now = new Date()): Dashboard {
  const d = s.data, leads = visibleLeads(s, u), ids = new Set(leads.map(l => l.id)), all = can(u, 'leads:all');
  const mine = <T extends { leadId: string | null }>(xs: T[]) => all ? xs : xs.filter(x => x.leadId && ids.has(x.leadId));
  const upcoming = mine(d.appointments).filter(a => a.status === 'Scheduled' && new Date(a.at) >= now).sort((a, b) => a.at.localeCompare(b.at));
  const today = istDay(now), converted = leads.filter(l => l.status === 'Converted').length;
  const comms = mine(d.communications);
  return {
    kpis: {
      totalLeads: leads.length, newToday: leads.filter(l => istDay(l.createdAt) === today).length,
      aiCalls: comms.filter(c => c.channel === 'voice').length, whatsapp: comms.filter(c => c.channel === 'whatsapp').length,
      qualified: leads.filter(l => QUALIFIED.includes(l.status)).length, meetings: upcoming.length,
      propertiesAvailable: d.properties.filter(p => p.availability === 'Available' && p.approval === 'Approved').length,
      conversionRate: leads.length ? Math.round(converted / leads.length * 1000) / 10 : 0,
    },
    trend: Array.from({ length: 14 }, (_, i) => { const date = istDay(new Date(now.getTime() - (13 - i) * 864e5)); return { date, count: leads.filter(l => istDay(l.createdAt) === date).length }; }),
    acquisition: SOURCES.map(source => { const x = leads.filter(l => l.source === source); return { source, total: x.length, converted: x.filter(l => l.status === 'Converted').length }; }),
    pipeline: LEAD_STATUSES.map(status => ({ status, count: leads.filter(l => l.status === status).length })),
    recentLeads: [...leads].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6),
    activities: [...mine(d.activities)].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8),
    agents: agentViews(s, all ? undefined : ids), appointments: upcoming.slice(0, 5),
    actions: mine(d.actions).filter(a => !a.done), notifications: all ? [...d.notifications].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6) : [],
    names: { leads: Object.fromEntries(leads.map(l => [l.id, l.name])), employees: Object.fromEntries(d.employees.map(e => [e.id, e.name])) },
  };
}
