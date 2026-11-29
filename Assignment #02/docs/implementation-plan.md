# FixFlow implementation plan

Goal: deliver every assessed requirement in the five-page Assignment 2 PDF, inside Assignment #02, with a verified GitHub commit and a source-only submission ZIP.

Architecture: NestJS 11 modules with controller/service separation and constructor injection. A typed FIXFLOW_STORE provider supplies cloned read snapshots and synchronous copy-on-write transactions. No asynchronous callback may run inside a transaction. JWT authentication and role guards precede DTO validation; ownership and all cross-record checks stay in services.

Decisions: in-memory single-process storage as specified; no frontend. Seed starts a reproducibly populated demo server because a separate process cannot retain an in-memory store. Password and signing secret come from environment configuration. Executable HTTP acceptance tests serve as the permitted API-collection equivalent. Source archives exclude credentials and generated output.

1. Define shared entities, store contract, DTO helpers and module interfaces. Write acceptance tests for authentication, strict inputs, access isolation and workflow failures.
2. Implement storage transactions, users, bcrypt password hashing, JWT guards, request middleware and response interceptor. Exercise rollback, provider replacement and lifecycle stages.
3. Implement categories, scoped discovery, all six status transitions, editing, capacity limits, feedback and reports. Mutations check authorization before state and commit audit history atomically.
4. Run HTTP tests covering all eleven acceptance scenario groups, including competing actions and correct final-technician attribution. Build and typecheck the production project.
5. Add setup/seed/API documentation, labeled real test output and a short architecture/lifecycle explanation. Package source, verify exclusions, commit only Assignment #02 and push to the provided repository.

Review focus: null/unknown DTO fields; malformed numeric strings; simultaneous capacity checks; rejected mutations leaving history unchanged; feedback after reopen and reassignment. Reopen follows the explicit rule: reject if the owner already has five active requests, even though RESOLVED itself counts as active.

Completion: all implementation and documentation steps are complete. Typecheck, production build, 19 tests, and the compiled-server smoke check pass. Independent review findings have regression coverage. See verification.md and test-output.txt for evidence.
