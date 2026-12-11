import { usesRetiredPassword } from './auth/credentials';
import { config } from './core/config';
import { log } from './core/logger';
import { acquireLock, JsonStore } from './data/store';
import { createApp } from './app';

const release = acquireLock(config.dataFile);
process.on('exit', release);
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => process.exit(0));

const store = new JsonStore();
if (usesRetiredPassword(store.data.users)) log('warn', 'accounts still use the retired demo password; stop the API and run: npm run credentials:rotate');
createApp(store).listen(config.port, config.host, () => log('info', 'api listening', { url: `http://${config.host}:${config.port}`, storage: store.mode }));
