---
name: run-local-stack
description: Start or troubleshoot the PayNexus local stack, run the API from source, or configure the documented Render deployment.
---

# Run PayNexus locally

## Full stack using Docker Compose

```bash
[ -f .env ] || ./scripts/generate-env.sh
docker compose up --build -d
docker compose ps
```

The UI is at `http://localhost:3000`, Swagger at `http://localhost:8080/swagger-ui.html`, and Mailpit at
`http://localhost:8025`. Follow `docs/RUNNING.md` for dummy/live UI mode.

## Run from source with local PostgreSQL

```bash
[ -f .env ] || ./scripts/generate-env.sh --random
./scripts/run-api.sh
```

The runner checks that PostgreSQL is accepting connections before launching the API. Configure
`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, and `DB_PASSWORD` in the ignored root `.env` to match the
existing local database. Compose is optional; use `docker compose up -d --wait postgres` only when you
want a disposable Compose-managed database.

## Render

Use Render PostgreSQL and a Docker Web Service for `paynexus-api`. Set the service root directory to
`paynexus-api`, use `Dockerfile`, health check `/actuator/health/readiness`, and
`SPRING_PROFILES_ACTIVE=prod`. Configure DB variables using Render's internal database connection
details, never `localhost`. Set application secrets in Render's environment settings; do not upload `.env`.
See `docs/RUNNING.md`.
