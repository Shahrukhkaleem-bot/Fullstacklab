# Lab 11: TechNest store in React

The TechNest e-commerce store from Lab 3 (Task 2), rebuilt as a React single-page app.

**Shahrukh Kaleem · BSCS-V-B**

## Run

```
npm install
npm run dev
```

Open the address Vite prints (usually http://localhost:5173). `npm run build` creates a production build.

## Features

Product search, category filters and sorting, product details with reviews, cart with promo codes (`FSWD10`, `WELCOME5`), sign up and log in, and checkout with validation. Data is kept in the browser's localStorage; there is no server.

## How the Lab 3 version maps to React

| Lab 3 | Lab 11 |
| --- | --- |
| Five HTML pages | Routes in `src/App.jsx` (React Router) |
| `innerHTML` templates and event listeners | Components in `src/components/` and `src/pages/` |
| `TN` global object in `app.js` | `src/context/StoreContext.jsx` (shared state) and `src/lib/store.js` (calculations) |
| Bootstrap JavaScript (carousel, modals, toasts) | React state, with Bootstrap used only for CSS |
| `js/data.js` | `src/data/products.js` |
