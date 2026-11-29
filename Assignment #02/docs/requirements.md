# Assignment requirements and evidence map

Student: **Shahrukh Kaleem — 241828**. Scope: FixFlow, CS-301 Assignment 2, Fall 2026. This map follows all five pages of the provided assignment. It is an index into runnable source and evidence, not a substitute for running the application.

| Assessed area | Marks | Implementation | Verification |
| --- | ---: | --- | --- |
| Accounts and access | 15 | `src/auth`, `src/users`: normalized unique email, bcrypt, JWT expiry, role metadata/guards, requester-only public registration; service ownership checks | Acceptance groups 1–2 |
| Catalog and discovery | 15 | `src/categories`, `src/requests`: unique categories, active-only catalog, deactivation, combined filters, scoped totals, stable sorting, pagination and details/history | Group 9; malformed query cases in group 4 |
| Requests and dispatch | 25 | `src/requests`: OPEN creation, owner editing/cancellation, eligible assignments, technician progress, close/reopen, limits and atomic history | Groups 3, 5–7, 11 |
| Dashboards and feedback | 15 | `src/reports`, `src/requests`: role counts, workload, unique owner feedback on CLOSED requests, final-repair technician averages | Groups 3 and 8 |
| Nest architecture and validation | 20 | Required feature modules, constructor injection, typed `FIXFLOW_STORE`, class DTOs, global transformation/whitelisting, route-ID validation, service business rules | Group 4; `test/store.test.ts`; architecture note |
| Lifecycle and cross-cutting behavior | 10 | Request-ID middleware with response-finish logs, one success-envelope interceptor, explicit protected-route lifecycle tracing | Group 10 and captured test output |
| **Total** | **100** | | |

## Required acceptance scenarios

Run `npm test`. `test/acceptance.test.ts` contains eleven numbered scenario groups. The table states what each group verifies; actual pass/fail results and selected diagnostics are in `docs/test-output.txt`.

| Group | Required evidence |
| ---: | --- |
| 1 | Registration/login succeed; normalized duplicate email, incorrect password, and attempted role escalation fail. No password/hash is exposed. |
| 2 | Missing, invalid, and expired JWTs fail; cross-role actions fail; one requester cannot read or mutate another requester's record. |
| 3 | OPEN → ASSIGNED → IN_PROGRESS → RESOLVED → CLOSED succeeds; feedback and dashboard counts reflect stored data. |
| 4 | Short descriptions, whitespace-only input, unknown/protected fields, malformed/fractional IDs, invalid enums, nulls, empty updates, and invalid pagination fail. |
| 5 | A sixth active requester record, a fourth active technician job, and unsupported-category assignment fail. |
| 6 | Completion before starting, unassigned-technician actions, and edit/cancel after assignment fail without changing history or assignment. |
| 7 | Reopening requires a reason, clears assignment, and preserves history; the active-request limit also applies to reopening. |
| 8 | Early/duplicate feedback fails; rating aggregation and attribution to the final repairer remain correct after reopen/reassignment. |
| 9 | Combined search/filter/pagination obey role scoping and totals; inactive categories prevent new requests but preserve history; reseeding restores demo data. |
| 10 | Request IDs match headers/envelopes; success has one wrapper; success/401/400 traces show the expected lifecycle and final response logs. |
| 11 | Competing creations and assignments cannot bypass limits; only successful actions append history. |

`test/store.test.ts` demonstrates replacing the `FIXFLOW_STORE` provider with a second fake implementation through Nest's testing module and verifies transaction rollback and detached reads. The explanation in [architecture.md](architecture.md) covers both provider replacement and single-process concurrency.

## Deliverable checklist

| Required deliverable | Submitted location |
| --- | --- |
| TypeScript source and modules | `src/` |
| Executable HTTP collection equivalent | `test/acceptance.test.ts`; manual examples in `requests.http` |
| Additional storage/DI verification | `test/store.test.ts` |
| Package manifest and lockfile | `package.json`, `package-lock.json` |
| TypeScript/Nest configuration | `tsconfig.json`, `tsconfig.build.json`, `nest-cli.json` |
| Environment placeholders | `.env.example` |
| Reproducible seed command | `npm run seed`; starts a populated server |
| Setup, tested versions, accounts, endpoints, limits | `README.md` |
| Labeled execution evidence | `docs/test-output.txt` |
| Architecture/lifecycle explanation, at most two pages | `docs/architecture.md` |
| Source-only roll-number archive | `npm run package` → `submission/241828.zip` |

The seed contains at least two requesters, three technicians, one dispatcher, the four named categories, and representative requests. The archive excludes installed dependencies, build output, `.env`, and live credentials. AI assistance and external libraries are acknowledged in the README. No frontend is required by the assignment.
