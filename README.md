# HolloVest: Phase 1 demonstration

A standalone, new project: AI business operations dashboard for construction, interiors, architecture and property sales.
**All data is fictional DEMO DATA. No calls, messages or external services are connected.**

## Important: stack differences from the Phase 1 brief
Package installation was blocked in the build environment, so:

| Requested | Used now |
|---|---|
| Next.js App Router | React 19 single-page app, hash routing, bundled by esbuild |
| Express.js | Node `http` server with a small typed router |
| PostgreSQL + Prisma at runtime | JSON-file store (local fallback). SQL schema verified on PostgreSQL 16; Prisma schema is an unvalidated draft |
| Framer Motion | CSS transitions and animations |

## Quick start
Needs Node.js 22+ and npm.

```bash
npm install
# Windows PowerShell: Copy-Item .env.example .env
npm run build
npm run start:api     # terminal 1, http://127.0.0.1:4000
npm run start:web     # terminal 2, http://localhost:3000
```
Open http://localhost:3000.

## Demo login (development only)
| Role | Email | Sees |
|---|---|---|
| Admin | admin@holloconnect.demo | Everything, including data reset |
| Manager | manager@holloconnect.demo | All leads, reports, integrations |
| Employee | sales@holloconnect.demo | Only leads assigned to Sneha Reddy |
| Registered demo user | Your registered email | All demo features, including reset |

There is **no default password**. On first start the API prints a random password for each account once in its terminal. Store them.
Lost them, or preparing for a client demo? Stop the API, run `npm run credentials:rotate`, then start it again.
You can also select **Create account** on the sign-in page, enter your first name, last name, email, phone and a password of at least 12 characters, then sign in to the Overview dashboard. Registration needs no email or phone verification. Registered accounts retain their chosen passwords when demo staff credentials are rotated. All registered accounts have administrator-equivalent permissions over shared fictional data; never use this build with real business data.

The password published with version 0.1.0 is retired. This build refuses to run with `NODE_ENV=production`.

## Demo scenario
Rahul Sharma (`L-1001`): Hebbal, ₹50,00,000, 1200 sq. ft. residential land. Open the lead to see rule-based candidate plots.
Dates are generated when the data is first seeded. Before a client demo, use **Settings → Reset demo data** (this also discards changes).

## What is simulated or upcoming
- Simulated: agent statuses and activity, call log, WhatsApp conversations, notifications.
- Upcoming: live voice and WhatsApp, AI execution, intelligent assignment, document intelligence, project tracking, calendar sync, property image upload.

Read `docs/AUDIT.md` for the current audit and blockers, and `docs/MIGRATION_PLAN.md` for the move to the requested stack.
See also `docs/` for architecture, development and API notes.
