# TripMaster AI

[Português](README.md) · **English**

TH7 developed this travel planner for the Software and AI Residency course. Higor published the original version. This edition builds on commit `c3d2b7e`.

A trip description drives a sequence of stages covering traveler profile, destination, transport, accommodation, experiences, budget and presentation. Users can track progress and revisit past itineraries. Costs and availability depend on the data used during generation.

## Run with Docker

Copy `.env.example` to `.env` and set `POSTGRES_PASSWORD`, `JWT_SECRET` and the API key for your chosen provider.

```sh
docker compose up -d --build
```

Compose applies the migrations before startup. Open http://localhost:3000. For public deployments, use an HTTPS reverse proxy.

## Run locally

Use Node.js 22, pnpm 10.4.1 and PostgreSQL. Copy `.env.example` to `.env`, set `DATABASE_URL` and generate a unique `JWT_SECRET`. Choose a provider in `LLM_PROVIDER` and set either `GEMINI_API_KEY` or `GROQ_API_KEY`. For password recovery by email, configure `APP_PUBLIC_URL`, `SMTP_USER` and `SMTP_PASS`.

```sh
pnpm install --frozen-lockfile
pnpm build && pnpm db:migrate
pnpm dev
```

Open `http://localhost:3000` or the port shown in the terminal.

## How itinerary generation works

Eight agents run in sequence. Their prompts are in `server/agents/prompts` and the stage order is defined in `shared/etapas.ts`.

| Variable | Purpose |
|---|---|
| `LLM_PROVIDER` | `gemini`, `groq` or `auto` (Gemini first) |
| `GROQ_API_KEY` | Also serves as a fallback on retries |
| `GROQ_API_KEYS` | Comma-separated Groq keys for rotation when rate limits apply |
| `GEMINI_MODEL`, `GROQ_MODEL` | Override the default models |

Each user can generate one itinerary at a time. If the server restarts during generation, the itinerary is marked as failed and can be retried.

## Verification

```sh
pnpm check
pnpm test
pnpm build
pnpm start
```

The default suite uses simulated Gemini and Groq responses and tests authentication without a database. `pnpm test:integration` requires a disposable PostgreSQL database with migrations applied. Optional `pnpm test:llm` sends real requests using your configured credentials and consumes provider quota.

### Disposable PostgreSQL integration test

After installing dependencies, run this from the repository root in Bash with Docker, Node.js 22 and pnpm 10.4.1. Use an empty local database only. If port 5432 is busy, choose a different host port and adjust the URL.

```bash
(
  set -e
  id=$(docker run -d --rm -p 127.0.0.1:5432:5432 -e POSTGRES_DB=app_test -e POSTGRES_USER=runner -e POSTGRES_PASSWORD=local_test postgres:18)
  trap 'docker stop "$id"' EXIT
  for i in {1..60}; do
    if docker exec "$id" pg_isready -h 127.0.0.1 -U runner -d app_test; then break; fi
    sleep 2
  done
  docker exec "$id" pg_isready -h 127.0.0.1 -U runner -d app_test
  export DATABASE_URL=postgresql://runner:local_test@127.0.0.1:5432/app_test
  pnpm db:migrate
  pnpm test:integration
)
```

For Neon, set `DATABASE_URL` to the TLS connection URL in the local environment. The Compose database is for local use. Start with an empty PostgreSQL database. The new baseline replaces the previous MySQL migrations and preserves case- and accent-insensitive login via ICU. Never run the integration suite against production.

[Public Trello board](https://trello.com/b/KWYtyD6I)
