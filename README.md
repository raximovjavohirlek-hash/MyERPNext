# NextPOS — Full‑Stack SaaS CRM/POS (Node.js + Next.js)

Production‑oriented full‑stack app with:
- **Backend**: Node.js (Express) + Prisma + PostgreSQL, with API integration tests
- **Frontend**: Next.js (App Router) + Zustand state, with React Testing Library component tests
- **E2E**: Playwright (key UI flows, including Integrations)
- **Docker**: local PostgreSQL via `docker-compose`

> Note: Current “Integrations” settings are **client‑side** (persisted to `localStorage`). Some integrations call external APIs directly from the browser (e.g. Telegram). For a real SaaS release, secrets must be stored server‑side and calls should be proxied via backend.

## Tech Stack

**Backend**
- Node.js, Express
- Prisma (PostgreSQL)
- JWT auth
- Vitest + Supertest

**Frontend**
- Next.js (React 19)
- Tailwind / shadcn UI
- React Testing Library + Vitest

**E2E**
- Playwright (Chromium)

## Repo Structure

```
backend/   # API server, Prisma schema/seed, API tests
frontend/  # Next.js app, component tests, Playwright e2e
```

## Local Setup (Docker + Dev)

### 1) Start PostgreSQL (Docker)

```bash
docker compose -f backend/docker-compose.yml up -d
```

### 2) Backend env + database

```bash
cd backend
cp .env.example .env
```

Update `backend/.env` (at least `DATABASE_URL`, `JWT_SECRET`).

Create schema + seed:

```bash
./node_modules/.bin/prisma db push
./node_modules/.bin/prisma db seed
```

Run backend:

```bash
npm run dev
```

### 3) Frontend env + dev server

```bash
cd ../frontend
cp .env.example .env.local
npm run dev
```

Open:
- Frontend: `http://127.0.0.1:3000` (or the port printed by Next)
- Backend: `http://localhost:4000/api/health`

## Testing

### Backend API tests

```bash
cd backend
npm test
```

> Backend tests expect PostgreSQL to be reachable and `psql` available, because they create a dedicated test schema.

### Frontend component tests

```bash
cd frontend
npm test
```

### Playwright E2E

First time only:

```bash
cd frontend
npx playwright install chromium
```

Run:

```bash
cd frontend
npm run test:e2e
```

## Production Notes (Recommended Before Real Launch)

- Move integration secrets (Telegram bot token, OFD token, Didox keys) to backend + encrypted storage (never `localStorage`).
- Restrict CORS, configure rate limiting, and add request validation everywhere.
- Add CI (GitHub Actions) to run `backend` tests + `frontend` tests + Playwright.
- Add proper config for production (logging, monitoring, error reporting).

