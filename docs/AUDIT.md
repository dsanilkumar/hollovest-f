# Phase 1 technical audit
Audit: 2 December 2026; final regression: 3 December 2026. Subject: working copy `holloconnect-ai-enterprise-v2` (0.2.0). The original 0.1.0 folder and ZIP were not modified.
Nothing was deployed. No other repository was accessed.

## 1. Verdict
Suitable for a supervised local demonstration with fictional data. **Not suitable** for real customer data, public hosting or production.
The requested technology stack is still not in place.

## 2. Technology stack
| Requested | Actual | Status |
|---|---|---|
| Next.js App Router | React SPA, hash routing, esbuild | Not implemented |
| React, TypeScript, Tailwind CSS | In use | Implemented; React type checking is weak (local stand-in declarations) |
| Framer Motion | CSS animations | Not implemented |
| Node.js + Express.js | Node `http` with a typed router | Express not implemented |
| PostgreSQL | JSON file at runtime | Schema verified only |
| Prisma | Draft schema file | Not implemented, not validated |

Limitation: one install attempt during this audit failed with `getaddrinfo ENOTFOUND registry.npmjs.org`. It was not retried.
`next`, `express`, `prisma`, `@prisma/client`, `framer-motion`, `pg`, `@types/react` and `typescript-eslint` are not resolvable from the project.

## 3. PostgreSQL and Prisma feasibility
A PostgreSQL 16 server is available in the audit environment. The application cannot use it here: no Node database driver or Prisma is installed.
Both are feasible once packages can be installed, but need an async data layer (see `MIGRATION_PLAN.md`).

## 4. Defects found and fixed
| # | Severity | Finding in 0.1.0 | Fix | Verified by |
|---|---|---|---|---|
| 1 | Critical | One unauthenticated `GET //` crashed the API | Request target parsing handled | Reproduced, regression test, live recheck |
| 2 | High | Demo password was built in, documented and shown to work; reset restored it after a password change | Random per-account passwords, rotate command, reset keeps accounts | Browser reproduction, tests, live check |
| 3 | High | Corrupt data stopped startup with a raw error and no backups existed; a missing file was silently reseeded | Validation, backups, restore command, refusal to reseed over backups | Probes, tests, CLI restore |
| 4 | High | Two API processes could write the same file | Lock file, stale lock recovery | Probe, live check including `kill -9` |
| 5 | Medium | Unlimited password guessing across different accounts | Per-address limit; password change throttled | Probe, test |
| 6 | Medium | No audit trail | Append-only `audit.log` | Test |
| 7 | Medium | A failed write could leave memory and disk different; no fsync | Rollback and fsync | Rollback tested with a thrown error; a real disk failure and power loss were not simulated |
| 8 | Medium | Login rejected when opened at `127.0.0.1` | Both loopback names accepted | Probe, test, live check |
| 9 | Medium | Completed appointments could be cancelled; staff on leave could be booked | 409 responses | Probe, test |
| 10 | Low | `null` budget was saved as 0 | Strict numbers | Probe, test |
| 11 | Low | Live data could not be exported for PostgreSQL | Export accepts a data file | Loaded into PostgreSQL |
| 12 | Low | Mobile: unreadable chart labels, truncated list titles, table needing sideways scroll | Narrow chart, wrapping rows, lead cards | Screenshots at 360 px |

## 5. Security review
| Area | Assessment |
|---|---|
| Password hashing | Salted scrypt, constant-time comparison. Synchronous, so heavy login traffic blocks the server |
| Authentication | Email and password only. No MFA, recovery or user management |
| Sessions | HttpOnly, SameSite=Strict, 8 h. In memory: all users signed out on restart (confirmed) |
| Authorization | Server-side per route; employee restrictions covered by tests. Employees can see colleague profiles and workload totals |
| API access | Anonymous requests to protected routes return 401. Health and auth endpoints are public by design; health reveals the storage mode |
| Input validation | Zod on bodies and filters; 100 KB limit |
| Throttling | In memory, resets on restart. Users sharing an address share limits |
| Sensitive data | Hashes not returned; new passwords not found in the data file or structured log. First-start passwords are printed to the terminal, so do not capture that output into shared logs. Data and backups are unencrypted |
| Audit logging | Non-GET requests and 403s. Reads are not recorded; the file can be edited by anyone with disk access |
| Transport | No TLS; servers bind to loopback |
| Frontend | No credentials in the web source. Version 0.1.0 files still contain the retired password |
| Dependencies | **No vulnerability scan was run** (registry unreachable) |

## 6. Persistence
| Question | Result |
|---|---|
| Survives restart | Yes for records and passwords; no for sessions |
| Concurrent updates | One process enforced. Requests run one at a time, but two users editing the same record: the last save wins, with no warning |
| Backup and recovery | Local, newest 20, at most one per 5 minutes of activity. Same disk, so no protection against disk loss |
| Corruption | Detected for unreadable JSON and missing collections. Individual field values are not validated on load |
| Scale | Whole file rewritten on each change; suitable for demo volumes only |

## 7. Feature status
| Feature | Status | Limits |
|---|---|---|
| Dashboard | Working | Call, WhatsApp and agent figures count simulated records |
| Leads | Working: create, search, filter, sort, status, assign, notes, timeline | No editing of contact details, no delete, no pagination |
| Property inventory | Working: add, filter, availability, approval | No full edit or delete; placeholder images |
| Employee management | **View only**: profiles, workload, assigned leads | No add or edit |
| Appointments | Working: book, complete, cancel | No reschedule, calendar sync or reminders |
| Follow-ups | Working manual tasks | No automation |
| Admin | Working: reports, CSV, reset, password change, actions, notifications | No user or role management; no audit log viewer |
| Construction, Interior, Architecture | Enquiry and specialist views | Project tracking upcoming |
| Smart Assignments | Manual assignment | Recommendations upcoming |
| AI Command Centre, Voice, WhatsApp | **Simulated** | No AI, calls or messages |
| Property candidates on a lead | Rule-based filter | Not AI |
| Document Intelligence | **Upcoming** | Nothing built |
| Integrations | Status page | Nothing connected |

## 8. UI and UX
Checked all sections as three roles at 1440, 768 and 360 px before fixes: no page-level horizontal overflow; the only error messages were the expected ones for a missing lead and a forbidden page.
After fixes the browser test rechecks manager and employee pages at 390 px, and key screens were reviewed at 360 px.
Loading, empty and API-down states exist. The visual identity is unchanged.
Open: long filter stack on phones, no retry button on errors, secondary panels can appear empty while loading or if their request fails, no formal accessibility or reduced-motion test.

## 9. Test results (this audit, version 0.2.0)
| Check | Result |
|---|---|
| TypeScript | Pass (weak React types) |
| Lint | Pass, 34 files, core rules on type-stripped code |
| API and persistence tests, including authentication | 20 of 20 pass |
| Web build | Pass |
| Extra browser checks after fixes: notification read, smart assignment, property availability, password change, reset keeps password | 5 of 5 pass (3 December) |
| Browser test (Chromium): 17 sections, forms, 3 roles, mobile, logout | Pass |
| PostgreSQL 16: schema load, SQL create/read/update/delete, constraints, dump and restore | Pass for demo seed and a live export |
| Application connected to PostgreSQL | **Not tested: not implemented** |
| Prisma validation and migrations | **Not run: not installed** |
| Fresh `npm install`, dependency audit | **Not run: blocked** |
| Other browsers, real devices, Windows, macOS, load testing | Not run |

## 10. Remaining blockers
1. Package registry unreachable: blocks Next.js, Express, Prisma, the database driver, Framer Motion, proper types and lint rules, and the dependency scan.
2. Therefore no database integration, migrations or persistent sessions in the requested form.
3. A target PostgreSQL instance and its credentials will be needed for integration and cutover.

## 11. Recommended next steps
1. Allow package installs, then complete stage 0 of `MIGRATION_PLAN.md`.
2. Express, then PostgreSQL with Prisma, before Next.js.
3. Add user management, persistent sessions, concurrency checks and TLS.
4. Fill the Phase 1 gaps: employee add and edit, lead and property editing.
5. Start Phase 2 only after the database and security gates pass.

## 12. Before a client demonstration
Stop the API, run `npm run credentials:rotate`, start it, sign in as admin, reset demo data. Demonstrate locally and describe simulated features as simulated.
