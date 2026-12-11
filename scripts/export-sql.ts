import { writeFileSync } from 'node:fs';
import { readDatabase } from '../apps/api/src/data/store';
import { buildSeed } from '../apps/api/src/data/seed';

// Business data only. Users are deliberately excluded so no password hashes are written to disk.
// Default: demo seed. With a data file path argument: export that live data instead.
const source = process.argv[2];
const d = source ? readDatabase(source) : buildSeed(() => 'unused-for-export');
const target = source ? new URL('../database/live-export.sql', import.meta.url) : new URL('../database/seed.sql', import.meta.url);
const q = (v: unknown): string => v === null || v === undefined ? 'NULL' : typeof v === 'number' || typeof v === 'boolean' ? String(v) : `'${(typeof v === 'object' ? JSON.stringify(v) : String(v)).replace(/'/g, "''")}'`;
const arr = (a: string[]) => `ARRAY[${a.map(q).join(',')}]::text[]`;
const out: string[] = ['BEGIN;'];
const ins = (t: string, cols: string, vals: string[]) => out.push(`INSERT INTO ${t} (${cols}) VALUES (${vals.join(',')});`);
for (const e of d.employees) ins('employees', 'id,name,department,specialization,expertise,capacity,availability', [q(e.id), q(e.name), q(e.department), q(e.specialization), arr(e.expertise), q(e.capacity), q(e.availability)]);
for (const l of d.leads) {
  ins('leads', 'id,name,phone,email,service,location,budget,requirements,source,status,employee_id,plot_size,created_at,last_interaction', [l.id, l.name, l.phone, l.email, l.service, l.location, l.budget, l.requirements, l.source, l.status, l.employeeId, l.plotSize, l.createdAt, l.lastInteraction].map(q));
  for (const t of l.timeline) ins('lead_events', 'lead_id,at,type,text,author', [l.id, t.at, t.type, t.text, t.by].map(q));
  for (const n of l.notes) ins('lead_notes', 'id,lead_id,at,author,text', [n.id, l.id, n.at, n.by, n.text].map(q));
}
for (const p of d.properties) ins('properties', 'id,title,category,location,locality,size_sqft,price,description,seller,availability,images,amenities,approval,is_demo', [q(p.id), q(p.title), q(p.category), q(p.location), q(p.locality), q(p.size), q(p.price), q(p.description), q(p.seller), q(p.availability), arr(p.images), arr(p.amenities), q(p.approval), q(true)]);
for (const a of d.agents) ins('agents', 'id,name,responsibility,status', [a.id, a.name, a.responsibility, a.status].map(q));
for (const a of d.activities) ins('agent_activities', 'id,at,agent_id,text,lead_id,simulated', [a.id, a.at, a.agentId, a.text, a.leadId, true].map(q));
for (const a of d.appointments) ins('appointments', 'id,lead_id,employee_id,title,type,at,status', [a.id, a.leadId, a.employeeId, a.title, a.type, a.at, a.status].map(q));
for (const f of d.followUps) ins('follow_ups', 'id,lead_id,employee_id,task,due,done', [f.id, f.leadId, f.employeeId, f.task, f.due, f.done].map(q));
for (const c of d.communications) ins('communications', 'id,channel,lead_id,at,summary,outcome,simulated', [c.id, c.channel, c.leadId, c.at, c.summary, c.outcome, true].map(q));
for (const n of d.notifications) ins('notifications', 'id,at,text,read', [n.id, n.at, n.text, n.read].map(q));
for (const a of d.actions) ins('admin_actions', 'id,at,text,lead_id,done', [a.id, a.at, a.text, a.leadId, a.done].map(q));
out.push('COMMIT;');
writeFileSync(target, out.join('\n') + '\n');
console.log(`wrote ${target.pathname} (${out.length - 2} rows)`);
