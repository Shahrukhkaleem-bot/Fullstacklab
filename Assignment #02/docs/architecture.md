# FixFlow architecture and request lifecycle

**Shahrukh Kaleem — 241828**

## Structure and dependency injection

`AppModule` composes `AuthModule`, `UsersModule`, `CategoriesModule`, `RequestsModule`, `ReportsModule`, and `StorageModule`. Controllers handle routes, validated DTOs, status codes, and the authenticated actor. Services enforce ownership, category eligibility, capacity, transitions, feedback, and reporting. Services receive dependencies through constructor injection; they do not construct other services or repositories.

`StorageModule` binds the shared `FIXFLOW_STORE` token to the in-memory provider and exports it. The typed contract offers `read` and `transaction`. Business services depend on the contract rather than the concrete class. In `test/store.test.ts`, Nest's test module overrides the same token with a small fake store; unchanged business-service code uses that replacement. This follows Nest's [custom-provider mechanism](https://docs.nestjs.com/fundamentals/custom-providers).

## Consistency and isolation

Reads receive detached snapshots. Each transaction clones the current state, synchronously performs every related check and mutation, then commits the draft only if the callback succeeds. Exceptions discard the draft, so failed actions cannot alter requests, assignments, counters, or history. Returned values are also detached. Transaction callbacks cannot be asynchronous.

Node's event loop runs each synchronous check-and-update callback to completion. Competing HTTP calls therefore recheck current committed counts and state before changing anything. The requester limit, technician limit, status change, and history event are one transaction. Password hashing occurs outside transactions; uniqueness is checked again at insertion. This strategy covers the assignment's single process; separate processes or durable persistence would require database transactions or equivalent shared locking. Request identity and filters remain method-local, never mutable singleton fields.

## Validation and access

JWT authentication establishes an actor; the role guard checks route metadata. Ownership and cross-record rules remain in services and precede state-specific disclosures. Existing unauthorized records return `403`. DTOs use class-validator/class-transformer; the global ValidationPipe enables transformation, whitelisting, and rejection of unknown fields. Numeric query values are explicitly converted, with integral/range checks; route IDs use a numeric parameter pipe. Passwords are never trimmed or returned. See Nest's [guards](https://docs.nestjs.com/guards) and [validation](https://docs.nestjs.com/techniques/validation) guides.

A random issuer scopes JWTs to one server lifetime; tokens from discarded storage cannot access new accounts with reused IDs after restart. Reserved JSON keys are rejected before transformation, and malformed JSON errors use a generic message so parser excerpts cannot disclose credentials.

## Observed protected-route lifecycle

The instrumented route is `POST /api/requests`; enable `TRACE_LIFECYCLE=true`. One request-ID middleware is bound with `app.use` before JSON parsing; two global `APP_GUARD` bindings execute in order (authentication, roles). One `APP_INTERCEPTOR` surrounds one `APP_PIPE` validation binding and controller/service execution. There is no parameter-ID pipe on this collection route. AsyncLocalStorage carries request-specific trace context. See the successful, authentication-failure, and validation-failure diagnostics in `docs/test-output.txt`.

| Outcome | Execution order |
| --- | --- |
| `201` success | Middleware entry → authentication guard → roles guard → interceptor entry → validation pipe → controller → service → interceptor return → middleware response-finish log. |
| `401` missing token | Middleware entry → authentication guard rejection → Nest error response → middleware response-finish log. Roles, interceptor, pipes, controller, and service are skipped. |
| `400` invalid DTO | Middleware entry → authentication guard → roles guard → interceptor entry → validation pipe rejection → interceptor error handling → Nest error response → middleware response-finish log. Controller and service are skipped. |

The interceptor wraps successful JSON once as `{ success: true, data, requestId }`, preserving the intended status. It propagates errors to Nest rather than converting them into successes. The middleware's response-finish callback records method, path, final status, and elapsed duration, including guard failures that never enter the interceptor. Logs exclude passwords, tokens, and authorization headers; every response carries `X-Request-Id`. The ordering matches Nest's [request lifecycle](https://docs.nestjs.com/faq/request-lifecycle) and [interceptor](https://docs.nestjs.com/interceptors) documentation.
