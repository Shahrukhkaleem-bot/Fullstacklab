# FixFlow — Campus Maintenance and Service Dispatch API

**Student:** Shahrukh Kaleem

**Roll number:** 241828

**Course:** Full Stack Web Development (CS-301), Fall 2026, Assignment 2

FixFlow is a NestJS/TypeScript API for requester complaints, dispatcher assignments, technician repairs, confirmation, and feedback. It implements the assignment's three roles, six allowed status transitions, scoped discovery, audit history, dashboards, validation, and request tracing.

## Environment and installation

Use Node.js **22.14.0 or newer**. The verified environment uses Node.js **22.14.0**, npm **11.1.0**, NestJS (`core`/`common`) **11.2.12**, `@nestjs/jwt` **11.0.2**, and TypeScript **5.9.3**. Installed validation/password libraries are `class-validator` **0.14.4**, `class-transformer` **0.5.1**, and `bcryptjs` **3.0.3**. The submitted `package-lock.json` pins the complete dependency tree.

From this directory:

```powershell
npm ci
Copy-Item .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

On macOS/Linux, use `cp .env.example .env` for the copy command. Edit the local `.env` file:

| Variable | Meaning |
| --- | --- |
| `PORT` | HTTP port; default `3000`. |
| `JWT_SECRET` | Replace the placeholder with a randomly generated secret of at least 32 characters. |
| `JWT_EXPIRES_IN_SECONDS` | Access-token lifetime in seconds; default `3600`. |
| `DEMO_PASSWORD` | Set your own local demo password: 8–72 characters with a letter and digit, at most 72 UTF-8 bytes. Required for seeded accounts. |
| `SEED_DEMO` | `true` seeds on normal startup; `false` starts empty. |
| `TRACE_LIFECYCLE` | `true` enables detailed stages on `POST /api/requests`. |

The checked-in `.env.example` contains placeholders only. Keep `.env`, passwords, and tokens out of submissions and Git. Passwords are hashed with bcrypt and excluded from API responses.

## Run, seed, and reset

```powershell
npm run build
npm run seed
```

`npm run seed` **starts the server with demo data and keeps running**. The data lives in that server process; it is not a database initialization command that exits. The base URL is `http://localhost:3000/api` unless `PORT` is changed. Stop it with Ctrl+C.

Other commands:

| Command | Purpose |
| --- | --- |
| `npm start` | Start compiled `dist/main.js`; run `npm run build` first. |
| `npm run start:dev` | Run the TypeScript source directly. |
| `npm run seed` | Start a freshly populated TypeScript demo server. |
| `npm run typecheck` | Check application and test TypeScript. |
| `npm test` | Run the executable HTTP acceptance suite and storage tests. |
| `npm run package` | Create the source-only `submission/241828.zip`. |

Normal startup is empty when `SEED_DEMO=false`; set it to `true` to seed with `npm start` or `npm run start:dev`. Restarting discards all registrations, changes, assignments, and feedback. Restart `npm run seed` to restore the initial demo records. IDs are stable during a process lifetime and reproducible after reseeding.

## Demonstration accounts

All six accounts use the `DEMO_PASSWORD` value from your local environment. No usable shared password is included in the repository.

| ID | Email | Role | Supported categories |
| --- | --- | --- | --- |
| 1 | `requester1@fixflow.test` | REQUESTER | — |
| 2 | `requester2@fixflow.test` | REQUESTER | — |
| 3 | `technician1@fixflow.test` | TECHNICIAN | Electrical, IT Support |
| 4 | `technician2@fixflow.test` | TECHNICIAN | Plumbing, Furniture |
| 5 | `technician3@fixflow.test` | TECHNICIAN | All four categories |
| 6 | `dispatcher@fixflow.test` | DISPATCHER | — |

Seeded category IDs are `1` Electrical, `2` Plumbing, `3` IT Support, and `4` Furniture. The seed includes these representative requests, with fixed November 1 timestamps and their audit history:

| Request ID | Owner ID | Category ID | Initial status | Technician ID |
| --- | --- | --- | --- | --- |
| 1 | 1 | 1 | OPEN | — |
| 2 | 1 | 3 | ASSIGNED | 3 |
| 3 | 2 | 2 | IN_PROGRESS | 4 |
| 4 | 2 | 4 | RESOLVED | 5 |
| 5 | 1 | 1 | CLOSED, feedback rating 5 | 5 |
| 6 | 2 | 3 | CANCELLED | — |

Public registration only creates requesters; it rejects a supplied role or ID.

## API interface

All routes begin with `/api`. Except registration and login, send `Authorization: Bearer <accessToken>`. Read the token from the login response's `data.accessToken` field.

| Method and route | Actor | Behavior / successful status |
| --- | --- | --- |
| `POST /auth/register` | Public | Register requester; `201`. |
| `POST /auth/login` | Public | Authenticate and obtain JWT; `200`. |
| `GET /categories` | Any authenticated user | List active categories; `200`. |
| `POST /categories` | Dispatcher | Create a category; `201`. |
| `PATCH /categories/:id` | Dispatcher | Edit or deactivate category; `200`. |
| `POST /requests` | Requester | Create own OPEN request; `201`. |
| `GET /requests` | Any authenticated user | List permitted requests with filters and pagination; `200`. |
| `GET /requests/:id` | Scoped actor | Request details, assignment, and chronological history; `200`. |
| `PATCH /requests/:id` | Owner | Edit submitted fields while OPEN; `200`. |
| `POST /requests/:id/cancel` | Owner | OPEN → CANCELLED; `200`. |
| `POST /requests/:id/assign` | Dispatcher | OPEN → ASSIGNED; `200`. |
| `POST /requests/:id/start` | Assigned technician | ASSIGNED → IN_PROGRESS; `200`. |
| `POST /requests/:id/resolve` | Assigned technician | IN_PROGRESS → RESOLVED; `200`. |
| `POST /requests/:id/close` | Owner | RESOLVED → CLOSED; `200`. |
| `POST /requests/:id/reopen` | Owner | RESOLVED → OPEN, clear assignment; `200`. |
| `POST /requests/:id/feedback` | Owner | Create feedback for CLOSED request; `201`. |
| `GET /dashboard` | Any authenticated user | Role-specific counts, workload, and dispatcher ratings; `200`. |

Requesters see their own records; technicians see their currently assigned records; dispatchers see all records. For an existing but inaccessible request, the response is consistently `403`. Services check authorization before state-specific failures.

Sample bodies (replace example values locally):

```json
{"fullName":"Campus Member","email":"member@example.test","password":"LOCAL_PASSWORD_WITH_LETTER_AND_DIGIT"}
```

```json
{"email":"requester1@fixflow.test","password":"YOUR_LOCAL_DEMO_PASSWORD"}
```

```json
{"name":"Safety Equipment","description":"Maintenance of campus safety equipment","active":true}
```

```json
{"title":"Projector will not turn on","description":"The classroom projector does not power on after checking its socket.","categoryId":1,"building":"Academic Block","room":"A-204","priority":"HIGH"}
```

Action bodies:

| Action | JSON body |
| --- | --- |
| Edit | `{"title":"Projector intermittently loses power"}` |
| Deactivate category | `{"active":false}` |
| Assign | `{"technicianId":3}` |
| Start, cancel, close | `{}` |
| Resolve | `{"resolutionNote":"Replaced the damaged power cable and verified stable projector operation."}` |
| Reopen | `{"reason":"The projector stopped working again during the next lecture."}` |
| Feedback | `{"rating":5,"comment":"The repair is working correctly."}` |

Text is trimmed before length checks; passwords are preserved exactly. Full names require 3–80 characters, passwords 8–72 with a letter and digit, category names 3–50, category descriptions 10–300, request titles 5–100, request descriptions 20–1000, buildings 2–80, rooms 1–30, resolution notes 20–1000, and reopening reasons 10–500. Passwords also have a 72 UTF-8-byte ceiling to prevent bcrypt truncation of multibyte text; bcrypt uses cost 12. Feedback ratings are integers 1–5; comments are optional and, when supplied, require 1–500 non-whitespace characters. IDs are positive integers. Booleans must be real JSON booleans. Empty updates, unknown properties, `null` values, and client-supplied protected fields are rejected.

Combine discovery filters, for example:

```text
GET /api/requests?search=projector&categoryId=1&status=OPEN&priority=HIGH&page=1&limit=10
```

Search is case-insensitive. Status accepts `OPEN`, `ASSIGNED`, `IN_PROGRESS`, `RESOLVED`, `CLOSED`, or `CANCELLED`; priority accepts `LOW`, `MEDIUM`, or `HIGH`. Page defaults to 1 and limit to 10; limit is at most 50. Results sort newest first with ID as the tie-breaker. Access scoping and combined filters run before totals and pagination.

Successful JSON responses have one envelope, including list results:

```json
{
  "success": true,
  "data": {
    "items": [],
    "pagination": {"page":1,"limit":10,"total":0,"totalPages":0}
  },
  "requestId": "generated-request-id"
}
```

Every response includes `X-Request-Id`. Errors retain NestJS error responses, for example `{"message":"...","error":"Bad Request","statusCode":400}`; they are not wrapped as successes. Codes: `400` invalid input, `401` authentication failure, `403` forbidden actor, `404` absent resource, `409` duplicate, capacity violation, or invalid transition.

## Workflow rules and reports

Only the six transitions in the endpoint table are allowed. CLOSED and CANCELLED are terminal. Owners can edit or cancel only OPEN requests. A requester may have at most five active requests, where active excludes CLOSED/CANCELLED. A technician may have at most three ASSIGNED/IN_PROGRESS jobs and must support the category. Reopening clears assignment while retaining history, and is rejected when the owner already has five active requests; RESOLVED itself counts as active under the assignment's definition.

Each successful status change appends an audit event, including creation. Rejected changes leave the request, assignment, and history unchanged. Feedback is allowed once after closure and belongs to the technician who completed the final repair, including after a reopening and new assignment. Dispatcher averages are rounded to two decimal places and are `null` when there is no feedback.

`GET /dashboard` returns `role` and `countsByStatus` for every role, including statuses with zero records. Requesters receive their own counts. Technicians receive assigned counts plus numeric `workload` (ASSIGNED + IN_PROGRESS). Dispatchers additionally receive `countsByCategory` entries (`categoryId`, `name`, `count`) and `technicians` entries (`technicianId`, `fullName`, `countsByStatus`, `workload`, `feedbackCount`, `averageRating`). Inactive and unused categories remain present in dispatcher counts.

## Executable tests and evidence

`npm test` is the submitted API-collection equivalent. It uses Node's `node:test`, `fetch`, and an isolated Nest application on a dynamically selected loopback port. The test `baseUrl` and access-token variables are populated at runtime. It starts and closes its own server, uses synthetic test-only configuration, and requires no running demo server or `.env`. There are no checked-in active tokens.

The eleven numbered acceptance groups in `test/acceptance.test.ts` cover every scenario from the PDF, including expected status codes, response content, unauthorized requests, malformed inputs, capacity races, reopening, final-technician feedback attribution, and lifecycle traces. Storage tests demonstrate replacing `FIXFLOW_STORE` with a fake without changing business services, rollback, and snapshot isolation.

Read [the requirement/evidence map](docs/requirements.md), [the short architecture and lifecycle explanation](docs/architecture.md), and [captured test output](docs/test-output.txt). Evidence is produced by real test execution; sample payloads above are documentation examples.

`requests.http` provides additional manual HTTP examples with `baseUrl`, password, and token variables. Set those variables locally, run the login examples, and copy each returned token into the appropriate role variable. The automated suite is the authoritative executable collection and supplies the complete rejection checks.

To capture fresh output in PowerShell:

```powershell
npm run build
npm run typecheck
npm test 2>&1 | Tee-Object -FilePath docs/test-output.txt
```

## Submission and limitations

Run `npm run package` after verification to create **`submission/241828.zip`**. The Node-only packager includes TypeScript source/tests, documentation/evidence, request examples, configuration, package manifest/lockfile, and `.env.example`. It excludes `.env`, `node_modules`, `dist`, Git metadata, and the output archive itself. Extract it into a new directory and use `npm ci` to reproduce dependencies.

This is the required single-process in-memory demonstration. It has no durable database, cross-process locking, frontend, email verification, refresh-token flow, or logout revocation. JWTs expire according to configuration and are invalidated when the server restarts: a random issuer binds tokens to that server lifetime, preventing an old token from authenticating as a new account that reuses a numeric ID after reset. Reassignment is supported through the required reopen-to-OPEN workflow; directly reassigning an ASSIGNED request is outside scope.

## Acknowledgments and references

OpenAI Codex AI assistance was used to interpret requirements, implement and review source, develop tests, and prepare documentation. Shahrukh Kaleem should review the complete submission and be prepared to explain and modify every feature during the demonstration, as required by the assignment.

External libraries used are NestJS (`common`, `core`, `platform-express`, `jwt`, and `testing`), `class-validator`, `class-transformer`, `bcryptjs`, `reflect-metadata`, `rxjs`, TypeScript, `ts-node`, and TypeScript definitions for Node/Express. Their exact versions are recorded in `package-lock.json`; the application uses these libraries through their public APIs.

Official NestJS references: [custom providers](https://docs.nestjs.com/fundamentals/custom-providers), [validation](https://docs.nestjs.com/techniques/validation), [guards](https://docs.nestjs.com/guards), [interceptors](https://docs.nestjs.com/interceptors), and [request lifecycle](https://docs.nestjs.com/faq/request-lifecycle).
