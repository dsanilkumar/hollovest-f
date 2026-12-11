// Offline maintenance. The API must be stopped (enforced by the data file lock).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { announce, rotate } from '../apps/api/src/auth/credentials';
import { config } from '../apps/api/src/core/config';
import { acquireLock, backup, backupDir, listBackups, readDatabase, writeAtomic } from '../apps/api/src/data/store';

const [command, name] = process.argv.slice(2), file = config.dataFile;
const release = acquireLock(file);
try {
  if (command === 'rotate') {
    const d = readDatabase(file);
    const issued = rotate(d.users);
    writeAtomic(file, JSON.stringify(d));
    announce(issued);
    console.log('Passwords rotated. Older backups still contain the previous password hashes.');
  } else if (command === 'backup') console.log('backup written:', backup(file));
  else if (command === 'restore') {
    if (!name) console.log(['Usage: npm run data:restore -- <backup name>', ...listBackups(file)].join('\n'));
    else {
      const source = join(backupDir(file), name);
      readDatabase(source);
      const content = readFileSync(source, 'utf8');
      if (existsSync(file)) backup(file);
      writeAtomic(file, content);
      console.log('restored from', name);
    }
  } else throw new Error('Unknown command. Use rotate, backup or restore.');
} finally { release(); }
