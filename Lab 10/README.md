# Lab 10 - TechNest store with cloud PostgreSQL (TypeORM)

Lab 9 (modules + full request flow) with the in-memory data replaced by a **PostgreSQL** database through TypeORM.
Tables are created automatically on start (`synchronize: true`) and the TechNest catalogue is seeded when the database is empty.

## Setup

1. Create a free PostgreSQL database online (Neon or Supabase) and copy its connection string.
2. Copy `.env.example` to `.env` and paste it as `DATABASE_URL=...`
3. Run:
```
npm install
npm start        # http://localhost:3000/api
```

A local PostgreSQL works too: `DATABASE_URL=postgresql://postgres:PASSWORD@localhost:5432/technest`.
SSL is switched on automatically for anything that is not `localhost`.

## Tables (entities)

| Entity | Table | Notes |
|---|---|---|
| `Product` | `products` | price, stock, badge, created/updated time |
| `Review` | `reviews` | rating 1-5, linked to a product by `productId` |
| `CartItem` | `cart_items` | one shared cart (no login in this lab) |
| `Order` + `OrderItem` | `orders`, `order_items` | one-to-many; items keep the name and price at purchase time |

Routes and the request flow (middleware, guard, interceptor, pipe + DTO, exception filter) are the same as Lab 9; the services now use TypeORM repositories and are `async`.

## Tests

`npm test` runs against a real PostgreSQL database and **wipes it first** (`DB_RESET=true`). Set `TEST_DATABASE_URL` to a throw-away database, never your real one.
