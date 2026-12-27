# TripMaster AI

[Português](README.md) · **English**

TH7 developed this travel planner for the Software and AI Residency course. Higor published the original version. This edition builds on commit `c3d2b7e`.

A trip description drives a sequence of stages covering traveler profile, destination, transport, accommodation, experiences, budget and presentation. Users can track progress and revisit past itineraries. Costs and availability depend on the data used during generation.

## Run locally

Use Node.js 22, pnpm 10.4.1 and MySQL. Copy `.env.example` to `.env`, set `DATABASE_URL` and generate a unique `JWT_SECRET`. Choose a provider in `LLM_PROVIDER` and set either `GEMINI_API_KEY` or `GROQ_API_KEY`. For password recovery by email, configure `APP_PUBLIC_URL`, `SMTP_USER` and `SMTP_PASS`.

```sh
pnpm install --frozen-lockfile
pnpm exec drizzle-kit migrate
pnpm dev
```

Open `http://localhost:3000` or the port shown in the terminal.

## Verification

```sh
pnpm check
pnpm test
pnpm build
pnpm start
```

The default suite uses simulated Gemini and Groq responses and tests authentication without a database. `pnpm test:integration` requires a disposable MySQL database with migrations applied. Optional `pnpm test:llm` sends real requests using your configured credentials and consumes provider quota.

### Disposable MySQL integration test

After installing dependencies, run this from the repository root in Bash with Docker, Node.js 22 and pnpm 10.4.1. Use an empty local database only. If port 3306 is busy, choose a different host port and adjust the URL.

```bash
(
  set -e
  id=$(docker run -d --rm -p 127.0.0.1:3306:3306 -e MYSQL_RANDOM_ROOT_PASSWORD=yes -e MYSQL_DATABASE=app_test -e MYSQL_USER=runner -e MYSQL_PASSWORD=local_test mysql:8.4)
  trap 'docker stop "$id"' EXIT
  for i in {1..60}; do
    if docker exec "$id" mysqladmin ping -h 127.0.0.1 --silent; then break; fi
    sleep 2
  done
  docker exec "$id" mysqladmin ping -h 127.0.0.1 --silent
  export DATABASE_URL=mysql://runner:local_test@127.0.0.1:3306/app_test
  pnpm exec drizzle-kit migrate
  pnpm test:integration
)
```

[Public Trello board](https://trello.com/b/KWYtyD6I)
