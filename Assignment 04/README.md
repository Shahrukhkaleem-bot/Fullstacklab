# FixFlow — Assignment 4: React frontend and backend

**Student:** Shahrukh Kaleem  
**Roll number:** 241828  
**Course:** Full Stack Web Development (CS-301)

FixFlow is a campus maintenance system. A requester reports a problem, a dispatcher assigns a technician, the technician records the repair, and the requester confirms it and rates it. This assignment adds a **React** frontend to the NestJS + PostgreSQL backend of Assignment 3.

## Run it

Needs Node.js 22.14 or newer. Run these from this folder.

```powershell
npm run setup     # install backend and frontend packages
npm run demo      # build and start without a database
```

Open http://127.0.0.1:3000. Demo mode keeps data in memory, so it resets when the server stops.

| Account | Role |
| --- | --- |
| requester1@fixflow.test, requester2@fixflow.test | Requester |
| technician1@fixflow.test (Electrical, IT Support) | Technician |
| technician2@fixflow.test (Plumbing, Furniture) | Technician |
| technician3@fixflow.test (all categories) | Technician |
| dispatcher@fixflow.test | Dispatcher |

The demo password is `Demo12345`. New requesters can also register from the login page. Sessions are per browser tab, so three tabs can show three roles side by side.

### With the real database (Supabase / PostgreSQL)

```powershell
Copy-Item backend/.env.example backend/.env   # then fill in the values
npm run db:migrate
npm run seed      # only fills an empty database; uses DEMO_PASSWORD
npm run build
npm start         # http://127.0.0.1:3000 (port comes from PORT)
```

For development with automatic reload, use `npm run dev` and open http://localhost:5173. The Vite server forwards `/api` to the backend on port 3000.

## How the requirement is covered

| Requirement | Where |
| --- | --- |
| Components | `frontend/src/components` (layout, table, forms, actions, shared UI) and `frontend/src/pages` |
| State management | React Context with `useReducer` for the session (`state/AuthContext.jsx`), Context for notifications (`state/ToastContext.jsx`), a `useLoad` hook for server data, URL parameters for list filters |
| Routing | React Router in `App.jsx`, with guest, signed-in and role-protected routes |
| Frontend–backend connectivity | `api/client.js` sends the JWT, unwraps responses and reports errors |
| Backend | `backend/src`: NestJS modules, JWT and role guards, DTO validation, PostgreSQL storage |

### Screens

| Route | Who | Purpose |
| --- | --- | --- |
| `/login`, `/register` | visitors | Sign in, create a requester account |
| `/` | all | Role-specific dashboard; dispatchers also see workload and ratings |
| `/requests` | all | Search, filter and paginate the requests you may see |
| `/requests/:id` | all | Details, history and the actions allowed for your role |
| `/requests/new`, `/requests/:id/edit` | requester | Report or edit a problem |
| `/categories` | dispatcher | Add, edit, deactivate and reactivate categories |

Screenshots are in `docs/screenshots`.

## API

All routes start with `/api`. Successful replies are `{ success, data, requestId }`.

| Method and path | Role |
| --- | --- |
| POST `/auth/register`, `/auth/login` | public |
| GET `/users/me` | signed in |
| GET `/users/technicians` | dispatcher |
| GET `/categories` | signed in |
| GET `/categories/all`, POST `/categories`, PATCH `/categories/:id` | dispatcher |
| GET `/requests`, `/requests/:id`, `/requests/:id/context` | signed in, scoped to your records |
| POST `/requests`, PATCH `/requests/:id` | requester |
| POST `/requests/:id/cancel`, `close`, `reopen`, `feedback` | owning requester |
| POST `/requests/:id/assign` | dispatcher |
| POST `/requests/:id/start`, `resolve` | assigned technician |
| GET `/dashboard` | signed in |

New since Assignment 3: `/users/me`, `/users/technicians`, `/categories/all`, `/requests/:id/context`, and serving the built React app from the same server.

## Tests and submission

```powershell
npm test          # frontend rule tests, then backend tests (in memory; takes a few minutes)
npm run package   # writes submission/241828.zip
```

Results of the last run are in `docs/test-output.txt`. The PostgreSQL storage code is unchanged from Assignment 3 and its database test suite was not rerun for this assignment.

## Known limitations

- The access token is kept in `sessionStorage` and lasts one hour; there is no refresh token.
- Lists refresh when you open or act on a page, not live.
- The server listens on the local machine only.

## Acknowledgments

Built with React, React Router, Vite, Bootstrap, Bootstrap Icons, NestJS and node-postgres. AI assistance was used; the author is responsible for understanding and demonstrating the code.
