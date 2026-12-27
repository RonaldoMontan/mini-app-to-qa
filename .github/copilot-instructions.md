# Project instructions

- This repository contains a Go API, a React/Vite frontend, and PostgreSQL. Keep changes focused and follow the existing code style.
- Use `docker compose up -d --build --wait` to start the full stack. PostgreSQL initializes from `database/001-schema.sql` and `database/002-seed.sql` on an empty data volume.
- The API reads `DATABASE_URL`, `PORT`, and `APP_ENV`; its database-backed readiness endpoint is `GET /healthz`.
- The frontend reads `API_PROXY_TARGET` and `FRONTEND_PORT`; API requests use relative `/api` paths and are proxied by Vite.
- Configure local Compose values through `.env`. Do not commit `.env` or real credentials.
- Keep the seeded demo account behavior consistent with the frontend defaults (`cliente` / `password`).
- Run the Go API tests with `cd app/api && go test ./...` when changing API behavior.