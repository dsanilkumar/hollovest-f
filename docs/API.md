# REST API
Success: `{ "data": ... }`. Failure: `{ "error": { "code", "message", "details?", "requestId" } }`.
Every non-GET request needs `X-Requested-With: holloconnect`; bodies are JSON. Authentication is the `hc_session` cookie.

| Method | Path | Permission |
|---|---|---|
| GET | /api/health | public |
| POST | /api/auth/register | public |
| POST | /api/auth/login | public |
| POST | /api/auth/logout | public |
| GET | /api/auth/me | signed in |
| POST | /api/auth/password | signed in |
| GET | /api/dashboard | dashboard:read |
| GET | /api/leads | leads:read |
| GET | /api/leads/:id | leads:read |
| POST | /api/leads | leads:assign |
| PATCH | /api/leads/:id/status | leads:write |
| PATCH | /api/leads/:id/assign | leads:assign |
| POST | /api/leads/:id/notes | leads:write |
| GET | /api/leads/:id/matches | properties:read |
| GET | /api/properties | properties:read |
| POST | /api/properties | properties:write |
| PATCH | /api/properties/:id | properties:write |
| GET | /api/employees | employees:read |
| GET | /api/agents | agents:read |
| POST | /api/agents/:id/simulate | agents:simulate |
| GET | /api/communications | comms:read |
| GET | /api/appointments | appointments:read |
| POST | /api/appointments | appointments:write |
| PATCH | /api/appointments/:id | appointments:write |
| GET | /api/followups | followups:read |
| POST | /api/followups | followups:write |
| PATCH | /api/followups/:id | followups:write |
| PATCH | /api/actions/:id | actions:write |
| PATCH | /api/notifications/:id | actions:write |
| GET | /api/integrations | integrations:read |
| POST | /api/system/reset | system:admin |

## Behaviour added in 0.2.0
- Amounts (budget, size, price) must be JSON numbers.
- 409: booking an employee who is on leave, or changing an appointment that is no longer Scheduled.
- 429: login or password-change throttling.
- New passwords need at least 12 characters.
- System reset keeps accounts and passwords.

## Query parameters
- `/api/leads`: q, status, service, source, employeeId (`none` for unassigned), sort (createdAt, lastInteraction, name, budget), order
- `/api/properties`: q, locality, category, availability, minPrice, maxPrice, minSize, maxSize
- `/api/communications`: channel (voice, whatsapp), required

## Bodies
- register: firstName, lastName, email, phone, password (at least 12 characters). Returns registered email; sign in separately. Registered users have full demo permissions.
- login: email, password. password change: current, next
- create lead: name, phone, email, service, location, budget, requirements, source
- lead status: status. assign: employeeId or null. note: text
- create property: title, category, locality, size, price, description, sellerName, sellerContact, amenities[]
- update property: availability?, approval?
- create appointment: leadId, employeeId, title, type, at (ISO, future). update: status (Completed, Cancelled)
- create follow-up: leadId, task, due (ISO, future). update: done
