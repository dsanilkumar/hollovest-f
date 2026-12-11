import { closeSync, copyFileSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import type { Database } from '../../../../packages/shared/types';
import { announce, newPassword } from '../auth/credentials';
import { config } from '../core/config';
import { log } from '../core/logger';
import { buildSeed } from './seed';

/** Persistence boundary. PostgreSQL is not implemented; see docs/MIGRATION_PLAN.md. */
export interface Store { readonly mode: string; readonly file: string; readonly data: Database; save(): void; reset(): void; transaction<T>(fn: () => T): T }

const KEEP = 20, INTERVAL = 5 * 60_000;
const LISTS = ['users','leads','properties','employees','agents','activities','appointments','followUps','communications','notifications','actions'] as const;
export const backupDir = (file: string) => join(dirname(file), 'backups');
export const listBackups = (file: string): string[] => existsSync(backupDir(file)) ? readdirSync(backupDir(file)).filter(f => f.startsWith(basename(file) + '.')).sort() : [];

export function readDatabase(file: string): Database {
  let d: Database;
  try { d = JSON.parse(readFileSync(file, 'utf8')) as Database; }
  catch (e) { throw new Error(`Data file ${file} is unreadable or corrupt (${(e as Error).message}). It was left untouched. Restore with: npm run data:restore`); }
  if (d?.version !== 1 || !LISTS.every(k => Array.isArray(d[k]))) throw new Error(`Data file ${file} has an unexpected structure. It was left untouched. Restore with: npm run data:restore`);
  return d;
}
export function backup(file: string): string {
  mkdirSync(backupDir(file), { recursive: true, mode: 0o700 });
  const target = join(backupDir(file), `${basename(file)}.${new Date().toISOString().replace(/[:.]/g, '-')}`);
  copyFileSync(file, target);
  for (const old of listBackups(file).slice(0, -KEEP)) unlinkSync(join(backupDir(file), old));
  return target;
}
export function writeAtomic(file: string, content: string): void {
  mkdirSync(dirname(file), { recursive: true });
  const fd = openSync(file + '.tmp', 'w', 0o600);
  try { writeFileSync(fd, content); fsyncSync(fd); } finally { closeSync(fd); }
  renameSync(file + '.tmp', file);
}
/** Only one process may own the data file; a second writer would silently overwrite the first one's changes. */
export function acquireLock(file: string): () => void {
  const lock = file + '.lock';
  mkdirSync(dirname(file), { recursive: true });
  for (let attempt = 0; ; attempt++) {
    try { writeFileSync(lock, String(process.pid), { flag: 'wx' }); break; }
    catch {
      const pid = Number(readFileSync(lock, 'utf8'));
      let alive = true;
      try { process.kill(pid, 0); } catch (e) { alive = (e as NodeJS.ErrnoException).code === 'EPERM'; }
      if (alive || attempt > 0) throw new Error(`Data file is in use by process ${pid}. Stop it first (or delete ${lock} if that process is not HolloConnect).`);
      unlinkSync(lock);
    }
  }
  return () => { try { unlinkSync(lock); } catch { /* already removed */ } };
}

export class JsonStore implements Store {
  readonly mode = 'json-file (local development fallback; PostgreSQL not connected)';
  data!: Database;
  private lastBackup = 0;
  constructor(readonly file = config.dataFile) {
    if (existsSync(file)) this.data = readDatabase(file);
    else if (listBackups(file).length) throw new Error(`Data file ${file} is missing but backups exist. Refusing to reseed over them. Restore with: npm run data:restore`);
    else this.seed();
  }
  private seed(): void {
    const issued: [string, string][] = [];
    this.data = buildSeed(email => { const p = newPassword(); issued.push([email, p]); return p; });
    this.save();
    log('info', 'demo dataset seeded', { file: this.file });
    announce(issued);
  }
  save(): void {
    if (existsSync(this.file) && Date.now() - this.lastBackup > INTERVAL) { backup(this.file); this.lastBackup = Date.now(); }
    writeAtomic(this.file, JSON.stringify(this.data));
  }
  /** Restores business data. Accounts and passwords are preserved. */
  reset(): void {
    backup(this.file);
    this.data = { ...buildSeed(() => 'discarded-placeholder'), users: this.data.users };
    this.save();
  }
  /** Rolls memory back if a change fails part-way, including a failed disk write. */
  transaction<T>(fn: () => T): T {
    const snapshot = structuredClone(this.data);
    try { return fn(); } catch (e) { this.data = snapshot; throw e; }
  }
}
