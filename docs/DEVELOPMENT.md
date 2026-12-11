# Development
```bash
npm install
cp .env.example .env          # optional
npm run dev:api               # reloads on change
npm run dev:web               # builds once and serves; run `npm run build` again after UI edits, then refresh
npm run check                 # typecheck, lint, API tests, build
npx playwright install chromium   # once, for the browser test
npm run test:e2e              # after build; uses ports 4100/3100
```
## Maintenance (stop the API first)
```bash
npm run credentials:rotate              # new random password per account
npm run data:backup
npm run data:restore                    # lists backups
npm run data:restore -- <backup name>
```
## Database
The running app uses `apps/api/.data/db.json` (created on first start). To start completely fresh, delete the whole `apps/api/.data` folder. PostgreSQL is **not** connected.
To create the PostgreSQL tables and load demo business data (users excluded):
```bash
createdb holloconnect_enterprise
npm run db:export-sql
psql -v ON_ERROR_STOP=1 -d holloconnect_enterprise -f database/schema.sql -f database/seed.sql
```
## Known tooling limits
- `apps/web/src/types/react.d.ts` is a minimal stand-in for `@types/react`, so React prop type checking is weak. When adding `@types/react` and `@types/react-dom`, delete that file and fix what surfaces.
- Lint strips types and applies ESLint core rules; add `typescript-eslint`.
- No lockfile is included. Commit the one your first `npm install` creates.

## PostgreSQL verification (schema only)
```bash
npm run db:verify                                          # demo seed
npm run db:export-sql -- apps/api/.data/db.json            # export live data (users excluded)
npm run db:verify -- database/live-export.sql
```
Needs a running PostgreSQL server and `createdb` permission. It does not test the application against PostgreSQL.
