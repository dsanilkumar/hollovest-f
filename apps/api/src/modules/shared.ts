import { randomUUID } from 'node:crypto';
import type { Lead, User } from '../../../../packages/shared/types';
import { ApiError } from '../core/http';
import { can } from '../auth/rbac';
import type { Store } from '../data/store';

export const newId = (prefix: string) => `${prefix}-${randomUUID().slice(0, 8)}`;
export const visibleLeads = (s: Store, u: User): Lead[] => can(u, 'leads:all') ? s.data.leads : s.data.leads.filter(l => l.employeeId === u.employeeId);
export function findLead(s: Store, u: User, id: string): Lead {
  const l = visibleLeads(s, u).find(x => x.id === id);
  if (!l) throw new ApiError(404, 'NOT_FOUND', 'Lead not found');
  return l;
}
export function touch(l: Lead, u: User, type: string, text: string): void {
  const at = new Date().toISOString();
  l.lastInteraction = at; l.timeline.push({ at, type, text, by: u.name });
}
export function need<T extends { id: string }>(list: T[], id: string, what: string): T {
  const x = list.find(i => i.id === id);
  if (!x) throw new ApiError(404, 'NOT_FOUND', `${what} not found`);
  return x;
}
