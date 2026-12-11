// Browser smoke test. Starts API and web on spare ports with a temporary data file. Requires `npm run build`.
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const PASSWORD = randomBytes(12).toString('base64url');
const dir = mkdtempSync(join(tmpdir(), 'hc-e2e-')), shots = process.env.SHOTS_DIR;
const env = { ...process.env, DATA_FILE: join(dir, 'db.json'), API_PORT: '4100', WEB_PORT: '3100', API_URL: 'http://127.0.0.1:4100', WEB_ORIGIN: 'http://localhost:3100', LOG_SILENT: '1', DEMO_PASSWORD: PASSWORD };
const procs = ['apps/api/src/server.ts', 'apps/web/serve.ts'].map(f => spawn(process.execPath, ['--import', 'tsx', f], { env, stdio: 'ignore' }));
const base = 'http://localhost:3100';
let browser;
try {
  for (let i = 0; ; i++) { try { if ((await fetch(base + '/api/health')).ok) break; } catch { /* not up yet */ } if (i > 100) throw new Error('servers did not start'); await new Promise(r => setTimeout(r, 100)); }
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('401')) errors.push(m.text()); });
  const shot = async n => { if (shots) { mkdirSync(shots, { recursive: true }); await page.waitForTimeout(600); await page.screenshot({ path: join(shots, n + '.png') }); } };
  await page.goto(base + '/#/leads');
  await page.getByRole('button', { name: 'Sign in' }).waitFor();
  await page.getByLabel('Email').fill('admin@holloconnect.demo');
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByTestId('lead-count').waitFor();
  const links = await page.locator('nav a').evaluateAll(a => a.map(x => [x.getAttribute('href'), x.textContent]));
  assert.equal(links.length, 17);
  for (const [href] of links) { await page.goto(base + '/' + href); await page.locator('main h1').waitFor(); assert.ok(!(await page.locator('main [role=alert]').count()), href); }
  await page.goto(base + '/#/'); await page.locator('[data-kpi="Total Leads"]').waitFor();
  assert.match(await page.locator('[data-kpi="Total Leads"]').innerText(), /\b32\b/);
  await shot('overview');
  await page.goto(base + '/#/leads'); await page.getByLabel('Search leads').fill('Rahul');
  await page.getByText('1 lead(s)', { exact: true }).waitFor();
  await page.getByRole('link', { name: 'Rahul Sharma' }).click();
  await page.getByLabel('New note').fill('Browser test note'); await page.getByRole('button', { name: 'Add note' }).click();
  await page.getByText('Browser test note').waitFor();
  await page.getByLabel('Lead status').selectOption('Negotiation');
  await page.getByText('Status changed from Qualified to Negotiation').waitFor();
  await shot('lead');
  await page.goto(base + '/#/properties'); await page.getByLabel('Locality filter').selectOption('Hebbal');
  await page.getByLabel('Category filter').selectOption('Apartment');
  await page.getByText('1 listing(s)').waitFor(); await shot('properties');
  const scoped = label => page.locator('main form').getByLabel(label, { exact: true });
  await page.goto(base + '/#/leads'); await page.getByRole('button', { name: 'New lead' }).click();
  for (const [l, v] of [['Customer name','Form Test'],['Phone number','+91 00000 55555'],['Email','f@example.com'],['Preferred location','Hebbal'],['Budget (₹)','100000'],['Requirements','test']]) await scoped(l).fill(v);
  await page.getByRole('button', { name: 'Save lead' }).click(); await page.getByRole('heading', { name: 'Form Test' }).waitFor();
  await page.goto(base + '/#/properties'); await page.getByRole('button', { name: 'Add demo property' }).click();
  for (const [l, v] of [['Title','Form Plot'],['Locality','Hebbal'],['Size (sq. ft.)','1200'],['Price (₹)','4000000'],['Demo seller name','S'],['Demo seller contact','s@example.com'],['Description','d']]) await scoped(l).fill(v);
  await page.getByRole('button', { name: 'Save property' }).click(); await page.getByText('[DEMO] Form Plot').waitFor();
  await page.goto(base + '/#/followups'); await page.getByLabel('Task').fill('Form follow-up'); await page.getByLabel('Due').fill('2099-01-05T10:00'); await page.getByRole('button', { name: 'Add follow-up' }).click();
  const task = page.locator('li', { hasText: 'Form follow-up' }); await task.getByRole('button', { name: 'Complete' }).click(); await task.getByRole('button', { name: 'Reopen' }).waitFor();
  await page.goto(base + '/#/appointments'); await page.getByLabel('Title').fill('Form visit'); await page.getByLabel('Date and time').fill('2099-01-05T10:00'); await page.getByRole('button', { name: 'Book' }).click();
  const visit = page.locator('li', { hasText: 'Form visit' }); await visit.getByRole('button', { name: 'Cancel' }).click(); await visit.getByText('Cancelled').waitFor();
  await page.goto(base + '/#/'); const done = page.getByRole('button', { name: 'Done' }); await done.first().waitFor(); const n = await done.count(); await done.first().click();
  await page.waitForFunction(c => [...document.querySelectorAll('button')].filter(b => b.textContent === 'Done').length === c, n - 1);
  await page.goto(base + '/#/reports'); const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export CSV' }).click()]); assert.ok(await file.path());
  await page.goto(base + '/#/agents'); await page.getByRole('button', { name: 'Generate simulated event' }).first().click(); await shot('agents');
  await page.setViewportSize({ width: 390, height: 844 }); await page.goto(base + '/#/'); await page.locator('[data-kpi="Total Leads"]').waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'no horizontal scroll on mobile');
  await shot('mobile');
  await page.getByRole('button', { name: 'Menu' }).click(); await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByRole('button', { name: 'Sign in' }).waitFor();
  for (const who of ['manager', 'sales']) {
    await page.getByLabel('Email').fill(who + '@holloconnect.demo'); await page.getByLabel('Password').fill(PASSWORD); await page.getByRole('button', { name: 'Sign in' }).click();
    await page.locator('[data-kpi="Total Leads"]').waitFor();
    for (const href of await page.locator('nav a').evaluateAll(a => a.map(x => x.getAttribute('href')))) {
      await page.goto(base + '/' + href); await page.locator('main h1').waitFor(); await page.waitForTimeout(150);
      assert.equal(await page.locator('main [role=alert]').count(), 0, who + href);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'mobile overflow ' + href);
    }
    await page.goto(base + '/#/'); await page.getByRole('button', { name: 'Menu' }).click(); await page.getByRole('button', { name: 'Sign out' }).click();
    await page.getByRole('button', { name: 'Sign in' }).waitFor();
  }
  assert.deepEqual(errors, []);
  console.log('e2e: passed (login, 17 nav pages, KPIs, lead search/note/status, property filters, simulation, forms, 3 roles, mobile, logout)');
} finally { await browser?.close(); procs.forEach(p => p.kill()); rmSync(dir, { recursive: true, force: true }); }
