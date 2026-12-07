import { headers as getHeaders } from 'next/headers.js'
import Image from 'next/image'
import { notFound, redirect } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'
import { fileURLToPath } from 'url'

import config from '@/payload.config'
import './styles.css'

const dbCommands = [
  {
    cmd: 'pnpm dev',
    desc: 'Starts the local Postgres Docker container, waits until it is ready, launches Next.js dev server, and automatically stops Postgres on Ctrl+C.',
  },
  {
    cmd: 'pnpm devsafe',
    desc: 'Clears the .next cache and runs pnpm dev.',
  },
  {
    cmd: 'pnpm db:start',
    desc: 'Starts (or creates) the local Postgres Docker container in the background.',
  },
  {
    cmd: 'pnpm db:stop',
    desc: 'Stops the running local Postgres container while preserving all data.',
  },
  {
    cmd: 'pnpm db:clear',
    desc: 'Removes the local Postgres container and wipes its Docker volume for a clean slate.',
  },
  {
    cmd: 'pnpm db:pull',
    desc: 'Prompts for a production Postgres URL and confirmation, then streams a pg_dump directly into your local dev database.',
  },
  {
    cmd: 'pnpm db:check',
    desc: 'Diffs your current Payload collections against the local database and interactively resolves any schema conflicts or renames.',
  },
]

const migrationCommands = [
  {
    cmd: 'pnpm migrate:create',
    desc: 'Generates a new Drizzle migration in src/migrations/ from your current collection changes.',
  },
  {
    cmd: 'pnpm migrate:status',
    desc: 'Shows which migrations have been applied and which are pending.',
  },
  {
    cmd: 'pnpm migrate',
    desc: 'Runs pending migrations against the database.',
  },
  {
    cmd: 'pnpm generate:types',
    desc: 'Regenerates TypeScript types in src/payload-types.ts from your Payload config.',
  },
  {
    cmd: 'pnpm generate:importmap',
    desc: 'Regenerates the admin UI import map after adding custom components.',
  },
  {
    cmd: 'pnpm update:payload',
    desc: 'Updates payload and all @payloadcms/* packages together in lockstep and regenerates the import map.',
  },
  {
    cmd: 'pnpm check',
    desc: 'Runs TypeScript typechecking (tsc --noEmit) and ESLint across the project.',
  },
]

export default async function HomePage() {
  if (process.env.NODE_ENV === 'production') {
    const frontendUrl = process.env.FRONTEND_URL?.trim()
    if (frontendUrl) {
      redirect(frontendUrl)
    }
    notFound()
  }

  const headers = await getHeaders()
  const payloadConfig = await config
  const payload = await getPayload({ config: payloadConfig })
  const { user } = await payload.auth({ headers })

  const fileURL = `vscode://file/${fileURLToPath(import.meta.url)}`

  return (
    <div className="home">
      <div className="content">
        <picture>
          <source srcSet="https://raw.githubusercontent.com/payloadcms/payload/3.x/packages/ui/src/assets/payload-favicon.svg" />
          <Image
            alt="Payload Logo"
            height={65}
            src="https://raw.githubusercontent.com/payloadcms/payload/3.x/packages/ui/src/assets/payload-favicon.svg"
            width={65}
          />
        </picture>
        {!user && <h1>Welcome to your new project.</h1>}
        {user && <h1>Welcome back, {user.email}</h1>}
        <div className="links">
          <a
            className="admin"
            href={payloadConfig.routes.admin}
            rel="noopener noreferrer"
            target="_blank"
          >
            Go to admin panel
          </a>
          <a
            className="docs"
            href="/api/graphql-playground"
            rel="noopener noreferrer"
            target="_blank"
          >
            GraphQL Playground
          </a>
          <a
            className="docs"
            href="https://payloadcms.com/docs"
            rel="noopener noreferrer"
            target="_blank"
          >
            Documentation
          </a>
        </div>

        <section className="readme">
          <h2>Template Guide</h2>
          <p className="intro">
            This Payload 4 (beta) + Next.js template uses PostgreSQL inside Docker for local
            development (managed automatically by <code>scripts/start-postgresql.mjs</code>) and
            exposes both REST (<code>/api/*</code>) and GraphQL (<code>/api/graphql</code>) APIs. In
            production (<code>NODE_ENV=production</code>), this guide page is hidden and
            automatically redirects visitors to <code>FRONTEND_URL</code> (or returns 404 if unset).
          </p>

          <h3>1. Quick Start</h3>
          <pre>
            <code>{`cp .env.example .env   # Configure DATABASE_URL, PAYLOAD_SECRET, FRONTEND_URL
pnpm install
pnpm dev               # Starts Postgres container + Next.js on http://localhost:3000`}</code>
          </pre>

          <h3>2. Database & Dev Workflow</h3>
          <div className="cmdGrid">
            {dbCommands.map(({ cmd, desc }) => (
              <div className="cmdRow" key={cmd}>
                <code>{cmd}</code>
                <span>{desc}</span>
              </div>
            ))}
          </div>

          <h3>3. Pulling Production Data Locally</h3>
          <ol>
            <li>
              Run <code>pnpm db:pull</code> and paste your production <code>postgres://...</code>{' '}
              connection string when prompted.
            </li>
            <li>
              If your local branch has newer collection/field changes than production, run{' '}
              <code>pnpm db:check</code> afterwards to interactively resolve any schema diffs.
            </li>
          </ol>

          <h3>4. Migrations & Codegen</h3>
          <p className="intro">
            During <code>pnpm dev</code>, Payload automatically pushes schema changes to your local
            Postgres container. Before deploying to production, create and commit a migration:
          </p>
          <div className="cmdGrid">
            {migrationCommands.map(({ cmd, desc }) => (
              <div className="cmdRow" key={cmd}>
                <code>{cmd}</code>
                <span>{desc}</span>
              </div>
            ))}
          </div>

          <h3>5. Deployment</h3>
          <p className="intro">
            You can deploy this template either to <strong>Coolify (Docker)</strong> or any{' '}
            <strong>Node.js PaaS</strong> (Railway, Render, Fly.io, VPS, etc.).
          </p>

          <h4>Option A: Coolify (Docker / Docker Compose)</h4>
          <ol>
            <li>
              Create a PostgreSQL database resource in Coolify on the shared <code>coolify</code>{' '}
              network (or enable <em>Connect to Predefined Network</em>).
            </li>
            <li>
              Create a new application resource in Coolify pointing to this repository and select{' '}
              <strong>Docker Compose</strong> (uses <code>docker-compose.yml</code>) or{' '}
              <strong>Dockerfile</strong> (uses <code>Dockerfile</code> with Next.js standalone
              output on port <code>3000</code>).
            </li>
            <li>
              Set environment variables in Coolify:
              <pre>
                <code>{`DATABASE_URL=postgres://<user>:<pass>@<coolify-pg-host>:5432/<db>
PAYLOAD_SECRET=<strong-random-secret>
FRONTEND_URL=https://your-frontend-domain.com`}</code>
              </pre>
            </li>
            <li>
              Persistent uploads are stored in the <code>payload_media</code> volume mounted at{' '}
              <code>/app/media</code>, and the container joins the external <code>coolify</code>{' '}
              network automatically.
            </li>
          </ol>

          <h4>Option B: Node.js PaaS (Railway, Render, etc.)</h4>
          <ol>
            <li>
              Set Node version to <code>24.22.3+</code> (or <code>26.13.1+</code>) and enable{' '}
              <code>pnpm</code> via Corepack.
            </li>
            <li>
              Configure build & start commands:
              <pre>
                <code>{`# Build command
pnpm install --frozen-lockfile && pnpm payload migrate && pnpm build

# Start command
pnpm start`}</code>
              </pre>
            </li>
            <li>
              Configure <code>DATABASE_URL</code>, <code>PAYLOAD_SECRET</code>, and{' '}
              <code>FRONTEND_URL</code> in your service environment variables, and attach a
              persistent disk to <code>/app/media</code> if storing uploads locally.
            </li>
          </ol>
        </section>
      </div>
      <div className="footer">
        <p>Update this page by editing</p>
        <a className="codeLink" href={fileURL}>
          <code>app/(frontend)/page.tsx</code>
        </a>
      </div>
    </div>
  )
}
