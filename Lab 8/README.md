# Lab 8 - TechNest store API in NestJS (modules, controllers, services)

The TechNest store from Lab 3 and Lab 7, rebuilt with NestJS. Data is kept in memory (it resets when the server restarts).

```
npm install
npm start        # http://localhost:3000/api   (set PORT to change)
npm test
```

## Structure

| Module | Controller routes (all under `/api`) | Service does |
|---|---|---|
| `StoreModule` (global) | - | holds the in-memory products, reviews, cart and orders |
| `ProductsModule` | `GET /products?q=&category=&maxPrice=&sort=` · `GET/PUT/DELETE /products/:id` · `POST /products` | search, filter, sort, validation, average rating |
| `ReviewsModule` | `GET/POST /products/:productId/reviews` | review rules (rating 1-5), 404 for unknown product |
| `CartModule` | `GET/POST /cart` · `PUT/DELETE /cart/:productId` | totals, stock check |
| `OrdersModule` | `GET/POST /orders` · `GET /orders/:id` · `POST /orders/:id/cancel` | checkout from the cart, stock reduction, cancel gives stock back |

Controllers only read the request and call a service; the services hold the rules. Modules share services through `exports` / `imports`.
