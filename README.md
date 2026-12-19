# Solardet Sales Tracker

[![CI](https://github.com/lukas2510/sod-sales-tracker-sample-task/actions/workflows/ci.yml/badge.svg)](https://github.com/lukas2510/sod-sales-tracker-sample-task/actions/workflows/ci.yml)

A full-stack web app that counts a sales team's closed deals and celebrates each one.
Anyone can watch the counter; only the team, holding an API key, can change it.
I built it in January 2026 as a take-home assignment; [TASK.md](TASK.md) is the original brief.

**Live demo:** https://sod-sales-tracker-sample-task.vercel.app

![The tracker: a large counter of closed deals, and below it the history of each sale with its timestamp](assets/screenshot.png)

## Features

- **Live counter** that counts up to every new value, with confetti when you add a deal.
- **Protected updates:** adding deals or setting the count needs the `x-api-key` header; the admin panel (gear icon) sends it.
- **Persistence** in MongoDB, so the count survives restarts and is the same on every device.
- **Bulk updates:** add several deals at once or set the count directly.
- **Sales history:** every deal with its timestamp, newest first, paginated.
- **Sync across devices:** every open tracker polls the API every 3 seconds; your own updates show at once.

## Tech stack

Next.js 16 (App Router, API routes), React 18, TypeScript, Tailwind CSS, MongoDB, Zod, Vitest, GitHub Actions, Vercel.

## Design decisions

- **One document per sale.**
  The count is the number of documents, so the count and the history cannot drift apart.
- **One codebase for frontend and API.**
  Next.js API routes run as serverless functions on Vercel, so there is no separate backend to host.
- **Input validated at the edge of the API.**
  Zod checks every request body: whole numbers only, no negative counts, at most 10,000 deals per request.
- **Constant-time key check.**
  The API compares SHA-256 digests of the keys with `timingSafeEqual`, so the response time does not reveal how much of a guessed key is right.
- **Polling instead of WebSockets.**
  A 3-second poll is enough for a team dashboard and works on serverless hosting without extra infrastructure.
- **A database that stays awake.**
  A Vercel cron job reads the API once a day, so the free MongoDB Atlas cluster never pauses for inactivity.
  A failed connection is not cached, so the app recovers on the next request after an outage.
- **Accessibility.**
  An `aria-live` region announces new counts to screen readers.

## Known limits

This is an MVP; a production version would add:

- user accounts (for example OAuth) instead of one shared API key,
- rate limiting,
- push updates (WebSockets or a managed service) instead of polling,
- end-to-end tests in a browser.

## Quality checks

| Check | Command | In CI |
|---|---|---|
| Lint (ESLint, Next.js rules) | `npm run lint` | yes |
| Type check | `npm run typecheck` | yes |
| Unit and API tests (Vitest, 56 tests) | `npm test` | yes |
| Dependency audit | `npm audit --audit-level=high` | yes |
| Production build | `npm run build` | yes |

The tests cover the business logic in [`lib/sales.ts`](lib/sales.ts) and every path of the API route, from a missing key to invalid bodies and database errors, with MongoDB mocked.

## Run it locally

Requirements: Node.js 20.9 or newer and Docker (for MongoDB).

```sh
git clone https://github.com/lukas2510/sod-sales-tracker-sample-task.git
cd sod-sales-tracker-sample-task
npm install

docker run -d --name sales-mongo -p 27017:27017 mongo:7

cat > .env.local <<'EOF'
MONGODB_URI=mongodb://localhost:27017/solardet
SALES_API_KEY=choose-a-secret
EOF

npm run dev
```

Open http://localhost:3000, click the gear icon and enter the key.
Any MongoDB works, MongoDB Atlas included: set `MONGODB_URI` to its connection string.

## API

### `GET /api/sales`

Public. Returns the count and one page of the history.

Query parameters: `page` (default 1) and `limit` (default 50, at most 100).

```json
{ "count": 150, "timestamps": ["2026-01-29T12:00:00.000Z"], "hasMore": true, "page": 1, "limit": 50 }
```

### `POST /api/sales`

Needs the header `x-api-key`.
The body either adds deals or sets the count, each at most 10,000:

```sh
curl -X POST http://localhost:3000/api/sales \
  -H "x-api-key: choose-a-secret" -H "Content-Type: application/json" \
  -d '{"increment": 1}'      # or '{"setCount": 50}'
```

A wrong or missing key returns 401, an invalid body 400.
