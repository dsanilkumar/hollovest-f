# Migration plan to the requested stack
Status: **not started**. Next.js, Express, Prisma, Framer Motion and runtime PostgreSQL are not implemented.
Prerequisite: an environment where `npm install` can reach the package registry.

Work on a branch. Keep the current app runnable until each stage passes its gate.

| Stage | Work | Gate before moving on |
|---|---|---|
| 0. Baseline | Initialise git, `npm install`, commit lockfile, `npm audit`, add `@types/react`, `@types/react-dom`, `typescript-eslint`; delete `src/types/react.d.ts` | `npm run check` and `test:e2e` pass |
| 1. Express | Mount the existing `Route` list on Express; keep auth, CSRF, origin, body limit, error shape, audit | All API tests pass unchanged |
| 2. Prisma schema | Create a PostgreSQL database; apply `database/schema.sql`; `prisma db pull`; review relations and enums; create a baseline migration | `prisma validate` passes; migrating an empty database yields the same tables and CHECK constraints (CHECKs need hand-written SQL in the migration) |
| 3. Repositories | Replace the synchronous `Store` with async repositories, module by module: users, leads, properties, then the rest. Database transactions replace `transaction()` | API tests pass against a real test database, including create, read, update, delete |
| 4. Concurrency | Add a `version` column to editable records and return 409 on stale writes; unique constraint or exclusion constraint against double booking | Parallel-request tests pass |
| 5. Sessions and audit | Store hashed sessions, throttle counters and audit events in tables | Sessions survive a restart; revocation works |
| 6. Data cutover | Stop API, back up, export live data, load, create users with new passwords, compare row counts and dashboard KPIs | Counts and KPIs match; restore rehearsal done |
| 7. Next.js | New `apps/web-next` with App Router; move pages one at a time; proxy `/api` with rewrites and set the trusted client address; server-side route protection | Browser tests pass against the new app |
| 8. Framer Motion | Add page and list transitions, respecting reduced motion | Visual review, no performance regression |

## Cutover cautions
- `db:export-sql` excludes users; they must be created separately with `password_hash`.
- `database/prisma/schema.prisma` is a generated draft without relations. It has never been validated.
- Money is `bigint` in SQL, which Prisma returns as `BigInt` and JSON cannot serialise directly. Convert in the repository or use another type.
- Rollback: keep the JSON file and backups untouched until PostgreSQL has been accepted.
