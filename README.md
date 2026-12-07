# Payload 4 + Next.js + PostgreSQL Template

Production-ready Payload CMS 4 (beta) template configured with PostgreSQL, automatic local Docker database management, GraphQL + REST APIs, and Coolify / Node.js PaaS deployment.

## 1. Quick Start (Local Development)

Requires **Node.js ≥ 24.22.3** (or ≥ 26.13.1), **pnpm**, and **Docker**.

```bash
cp .env.example .env   # Configure DATABASE_URL, PAYLOAD_SECRET, FRONTEND_URL
pnpm install
pnpm dev               # Starts Postgres container + Next.js on http://localhost:3000
```

- **Frontend Guide (dev only):** `http://localhost:3000` (in `NODE_ENV=production`, `/` redirects to `FRONTEND_URL` or returns 404 if unset).
- **Admin Panel:** `http://localhost:3000/admin`
- **GraphQL Endpoint:** `http://localhost:3000/api/graphql`
- **GraphQL Playground:** `http://localhost:3000/api/graphql-playground`

---

## 2. Database & Dev Scripts

Local Postgres is managed automatically via [`scripts/start-postgresql.mjs`](./scripts/start-postgresql.mjs) using the database name and port from `DATABASE_URL` in `.env`:

| Command         | Description                                                                                                                                      |
| :-------------- | :----------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`      | Starts (or creates) the local Postgres Docker container, waits until ready, starts `next dev`, and **automatically stops Postgres on `Ctrl+C`**. |
| `pnpm devsafe`  | Clears `.next` and runs `pnpm dev`.                                                                                                              |
| `pnpm db:start` | Starts the local Postgres container in the background.                                                                                           |
| `pnpm db:stop`  | Stops the local Postgres container while preserving its data volume.                                                                             |
| `pnpm db:clear` | Force-removes the local Postgres container and wipes its Docker volume (`pg-<db>-<port>-data`).                                                  |
| `pnpm db:pull`  | Prompts for a production `postgres://...` URL and confirmation, then streams `pg_dump` directly into your local dev database.                    |
| `pnpm db:check` | Diffs your current Payload collections against the local database and interactively resolves any schema conflicts or column/table renames.       |

---

## 3. Migrations & Types

During `pnpm dev`, Payload automatically pushes collection/field changes to your local Postgres database. Before deploying to production:

```bash
pnpm generate:types       # Regenerates src/payload-types.ts
pnpm generate:importmap   # Regenerates the admin UI import map
pnpm migrate:create       # Creates a new Drizzle migration in src/migrations/
pnpm migrate:status       # Checks applied vs. pending migrations
pnpm migrate              # Applies pending migrations
```

---

## 4. Keeping Payload & Dependencies Updated

All `@payloadcms/*` packages and `payload` should always stay on the **exact same version**. Use the built-in update scripts:

```bash
# Update only Payload and @payloadcms/* packages to the latest release + regenerate importmap:
pnpm update:payload

# Update all dependencies in package.json to latest + regenerate importmap:
pnpm update:deps

# Verify types and ESLint after updating:
pnpm check
```

---

## 5. Deployment

### Option A: Coolify (Docker / Docker Compose)

1. Create a PostgreSQL resource in Coolify on the `coolify` network (or enable _Connect to Predefined Network_).
2. Create an Application resource in Coolify using **Docker Compose** ([`docker-compose.yml`](./docker-compose.yml)) or **Dockerfile** ([`Dockerfile`](./Dockerfile), standalone Next.js build on port `3000`).
3. Set environment variables in Coolify:
   ```env
   DATABASE_URL=postgres://<user>:<pass>@<coolify-pg-host>:5432/<db>
   PAYLOAD_SECRET=<strong-random-secret>
   FRONTEND_URL=https://your-frontend-domain.com
   ```
4. Media uploads are persisted in the `payload_media` volume mounted at `/app/media`, and the container joins the external `coolify` network automatically.

### Option B: Node.js PaaS (Railway, Render, Fly.io, VPS)

- **Build command:**
  ```bash
  pnpm install --frozen-lockfile && pnpm payload migrate && pnpm build
  ```
- **Start command:**
  ```bash
  pnpm start
  ```
- Set `DATABASE_URL`, `PAYLOAD_SECRET`, and `FRONTEND_URL` in your environment variables, and mount persistent storage at `/app/media` if storing uploads locally.
