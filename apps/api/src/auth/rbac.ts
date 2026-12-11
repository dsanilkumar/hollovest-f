import type { Role, User, PublicUser } from '../../../../packages/shared/types';

const EMPLOYEE = ['dashboard:read','leads:read','leads:write','properties:read','employees:read','agents:read','appointments:read','appointments:write','followups:read','followups:write','comms:read'];
const MANAGER = [...EMPLOYEE, 'leads:all','leads:assign','properties:write','sellers:read','actions:write','agents:simulate','reports:read','integrations:read'];
const ADMIN = [...MANAGER, 'system:admin'];
// Local fictional-data demo only: self-registered accounts have full demo access.
// Keep CUSTOMER as the stored role so existing accounts and credential rotation are unchanged.
export const PERMISSIONS: Record<Role, string[]> = { ADMIN, MANAGER, EMPLOYEE, CUSTOMER: [...ADMIN] };
export const can = (u: User, p: string): boolean => PERMISSIONS[u.role].includes(p);
export function publicUser(u: User): PublicUser {
  const { passwordHash: _hidden, ...rest } = u;
  return { ...rest, permissions: PERMISSIONS[u.role] };
}
