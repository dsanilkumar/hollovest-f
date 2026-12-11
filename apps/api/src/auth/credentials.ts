import { randomBytes } from 'node:crypto';
import type { User } from '../../../../packages/shared/types';
import { config } from '../core/config';
import { hashPassword, verifyPassword } from './password';
import { RETIRED_PASSWORD } from '../core/config';

export const newPassword = (): string => config.demoPassword ?? randomBytes(12).toString('base64url');

/** Shown once on the operator's terminal. Never logged, never written to disk in plaintext. */
export function announce(list: [string, string][]): void {
  if (config.hostedDemo || config.demoPassword || process.env.LOG_SILENT === '1') return;
  process.stderr.write('\nNEW DEMO PASSWORDS (shown once, store them now):\n' + list.map(([e, p]) => `  ${e}  ${p}`).join('\n') + '\nLost them? Stop the API and run: npm run credentials:rotate\n\n');
}
// Only staff/demo credentials are rotated; public customer passwords are preserved.
export function rotate(users: User[]): [string, string][] {
  return users.filter(u => u.role !== 'CUSTOMER').map(u => { const p = newPassword(); u.passwordHash = hashPassword(p); return [u.email, p]; });
}
export const usesRetiredPassword = (users: User[]): boolean => users.some(u => verifyPassword(RETIRED_PASSWORD, u.passwordHash));
