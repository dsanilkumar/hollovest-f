# Architecture
```
Browser ── apps/web (static React app + /api proxy, :3000) ── apps/api (REST, :4000) ── Store ── apps/api/.data/db.json
```
- `packages/shared`: domain types and enumerations used by both apps.
- `apps/api/src/core`: configuration, structured JSON logging, errors, validation, routing helpers.
- `apps/api/src/auth`: scrypt password hashing, sessions, role permissions.
- `apps/api/src/modules`: dashboard calculations and routes.
- `apps/api/src/data`: `Store` interface, JSON implementation, demo seed.
- `apps/api/src/adapters`: provider adapter contracts; every provider reports not connected.

## Persistence
- Writes go to a temporary file, are fsynced, then renamed. A failed change is rolled back in memory.
- A lock file allows one writing process. Corrupt or missing data is never silently replaced when backups exist.
- Backups in `.data/backups` (newest 20): on the first write after start, then at most every 5 minutes while writing, and before reset.
  Changes made after the latest backup are not recoverable from it.

## Security
- Passwords: random per account at first start; salted scrypt; hashes never returned by the API.
- Sessions: random token in an HttpOnly, SameSite=Strict cookie, SHA-256 keyed in memory, 8 h expiry. Lost on API restart.
- Authorization: checked on the server per route; employees are limited to their own leads; seller details need `sellers:read`.
- Throttling: 5 failures per address and account, 20 per address, per 15 minutes; 5 for password change. In memory.
- CSRF: custom header and origin check. Input validated with Zod. 100 KB body limit.
- Audit trail: `.data/audit.log` records non-GET requests and 403 responses (actor, address, path, status). Not tamper-proof, not rotated.

## Not production ready
No TLS, user management, MFA, persistent sessions or database. See `AUDIT.md`.

## Path to the target stack
See `MIGRATION_PLAN.md`.
