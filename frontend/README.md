# Frontend

Review dashboard for the fraud risk engine: see payment totals, work through flagged payments, and approve or block them.

Built with React, TypeScript, Vite, Tailwind CSS, shadcn/ui, React Router, TanStack Query, TanStack Table and Axios.

## Run it

The backend API must be running on port 3000 (see the main README).

```bash
npm install
npm run dev
```

Then open http://localhost:5173. In development, Vite forwards `/api` requests to the backend, so no CORS setup is needed.

## Pages

| Route | Page |
|---|---|
| `/` | Dashboard: totals, flag rate, payments by status, latest flagged payments |
| `/payments` | Every payment, with status and kind filters and paging |
| `/payments?status=flagged` | Review queue |
| `/payments/:id` | Payment details, score, review history, and approve and block |

## How the code is organised

```
src/
├── api/         the only code that calls the backend (Axios)
├── hooks/       TanStack Query hooks that pages use to read and change data
├── components/  shared pieces: table, status badge, review dialog, chart...
│   └── ui/      shadcn/ui components
├── lib/         formatting for money, dates, statuses and reasons
├── pages/       one file per page
├── layouts/     the navigation around every page
└── types.ts     the shapes of the API's responses
```

Pages never call the API directly: a page uses a hook, and the hook calls a function in `api/`.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Typecheck and build for production into `dist/` |
| `npm run lint` | Run ESLint |
| `npm run preview` | Serve the production build locally |
