# Lab 9 - NestJS request flow (TechNest store)

Lab 8 plus the complete NestJS request flow. Data is kept in memory.

```
npm install
npm start        # http://localhost:3000/api
npm test
```

## What happens to one request

```
Client
  -> 1 Middleware       LoggerMiddleware            common/logger.middleware.ts   (all routes)
  -> 2 Guard            AdminGuard                  common/admin.guard.ts         (POST/PUT/DELETE /products)
  -> 3 Interceptor      TimingInterceptor (before)  common/timing.interceptor.ts  (global)
  -> 4 Pipe             ParseIntPipe + BodyPipe     common/body.pipe.ts + dto/*   (ids, bodies)
  -> 5 Controller + Service
  -> 6 Interceptor      TimingInterceptor (after)   adds the X-Response-Time header
  -> 7 Exception filter AllExceptionsFilter         only if something threw
  -> 8 Response
```

| Stage | What it does here |
|---|---|
| Middleware | Logs `METHOD url`, then the status code when the response is sent. Attached in `app.module.ts` (`configure`). |
| Guard | Creating, changing or deleting products needs the header `x-role: admin`, otherwise **403**. Reading products is public. |
| Interceptor | Starts a timer before the controller and sets `X-Response-Time` after it. |
| Pipe | `ParseIntPipe` turns `:id` into a number (400 if not numeric). `BodyPipe` (a `ValidationPipe`) checks bodies against the DTO classes, trims strings, drops unknown fields and returns every problem in one 400. |
| Exception filter | Every error becomes `{ statusCode, message, path, timestamp }`. |

The global parts are registered in `src/setup.ts`, the middleware in `src/app.module.ts`, the guard with `@UseGuards(AdminGuard)` in `products.controller.ts`.
Each stage prints one numbered line (`[1 Middleware] ...`), so the order can be watched in the terminal. Set `FLOW_LOG=off` to silence it.

Try it:
```
curl -i -X POST localhost:3000/api/products -H "Content-Type: application/json" -d "{\"name\":\"x\"}"                       # guard stops it: 403
curl -i -X POST localhost:3000/api/products -H "x-role: admin" -H "Content-Type: application/json" -d "{\"name\":\"x\"}"    # pipe stops it: 400
```
