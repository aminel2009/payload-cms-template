import 'dotenv/config'
import { spawn, spawnSync } from 'node:child_process'
import readline from 'node:readline/promises'

const raw = process.env.DATABASE_URL
if (!raw) {
  console.error('DATABASE_URL is not set in .env')
  process.exit(1)
}

const url = new URL(raw)
const host = url.hostname
const port = url.port || '5432'
const user = decodeURIComponent(url.username)
const password = decodeURIComponent(url.password)
const db = url.pathname.replace(/^\//, '')

const isLocal = ['localhost', '127.0.0.1', '::1'].includes(host)
const name = `pg-${db}-${port}`
const volume = `${name}-data`
const docker = (...args) => spawnSync('docker', args, { encoding: 'utf8' })

function ensureDocker() {
  if (docker('--version').status !== 0) {
    console.error('Docker is not installed or not running.')
    process.exit(1)
  }
}

async function ensureContainerRunning() {
  ensureDocker()
  const inspect = docker('inspect', '-f', '{{.State.Running}}', name)
  let startedByUs = false

  if (inspect.status === 0) {
    if (inspect.stdout.trim() !== 'true') {
      console.log(`Starting existing container ${name}...`)
      const startRes = docker('start', name)
      if (startRes.status !== 0) {
        console.error(startRes.stderr)
        process.exit(1)
      }
      startedByUs = true
    } else {
      console.log(`Postgres container ${name} is already running.`)
    }
  } else {
    console.log(`Creating Postgres container ${name} on port ${port}...`)
    const res = docker(
      'run',
      '-d',
      '--name',
      name,
      '-e',
      `POSTGRES_USER=${user}`,
      '-e',
      `POSTGRES_PASSWORD=${password}`,
      '-e',
      `POSTGRES_DB=${db}`,
      '-p',
      `127.0.0.1:${port}:5432`,
      '-v',
      `${volume}:/var/lib/postgresql/data`,
      'postgres:16',
    )
    if (res.status !== 0) {
      console.error(res.stderr)
      process.exit(1)
    }
    startedByUs = true
  }

  for (let i = 0; i < 30; i++) {
    if (docker('exec', name, 'pg_isready', '-U', user, '-d', db).status === 0) {
      console.log('Postgres is ready.')
      return startedByUs
    }
    await new Promise((r) => setTimeout(r, 1000))
  }

  console.error('Postgres did not become ready in time.')
  process.exit(1)
}

const action = process.argv[2]

if (action === '--stop') {
  if (!isLocal) process.exit(0)
  console.log(`Stopping Postgres container ${name}...`)
  docker('stop', name)
  process.exit(0)
}

if (action === '--clear') {
  if (!isLocal) {
    console.error(`DATABASE_URL points to ${host}, refusing to clear non-local DB.`)
    process.exit(1)
  }
  console.log(`Removing Postgres container ${name} and volume ${volume}...`)
  docker('rm', '-f', name)
  docker('volume', 'rm', '-f', volume)
  console.log('Local Postgres database cleared.')
  process.exit(0)
}

if (action === '--pull') {
  if (!isLocal) {
    console.error(`DATABASE_URL points to ${host}, refusing to overwrite non-local DB.`)
    process.exit(1)
  }

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
  try {
    const prodInput = (
      await rl.question('Enter production PostgreSQL URL (postgres://...): ')
    ).trim()

    if (!prodInput) {
      console.error('Aborted: no production URL provided.')
      process.exit(1)
    }

    let prodUrl
    try {
      prodUrl = new URL(prodInput)
    } catch {
      console.error('Aborted: invalid URL format.')
      process.exit(1)
    }

    if (!['postgres:', 'postgresql:'].includes(prodUrl.protocol)) {
      console.error('Aborted: URL must start with postgres:// or postgresql://')
      process.exit(1)
    }

    if (
      ['localhost', '127.0.0.1', '::1'].includes(prodUrl.hostname) &&
      (prodUrl.port || '5432') === port &&
      prodUrl.pathname.replace(/^\//, '') === db
    ) {
      console.error('Aborted: production URL points to the same local database.')
      process.exit(1)
    }

    const confirm = (
      await rl.question(
        `⚠️  This will OVERWRITE local database "${db}" (${host}:${port}) with data from "${prodUrl.hostname}". Continue? (y/N): `,
      )
    )
      .trim()
      .toLowerCase()

    if (confirm !== 'y' && confirm !== 'yes') {
      console.log('Aborted.')
      process.exit(0)
    }

    const startedByUs = await ensureContainerRunning()

    console.log(`Pulling database from ${prodUrl.hostname} into local "${db}"...`)
    const pullRes = spawnSync(
      'docker',
      [
        'exec',
        '-e',
        `PROD_DB_URL=${prodInput}`,
        name,
        'sh',
        '-c',
        `pg_dump --clean --if-exists --no-owner --no-privileges "$PROD_DB_URL" | psql -v ON_ERROR_STOP=1 -U "${user}" -d "${db}"`,
      ],
      { stdio: 'inherit' },
    )

    if (startedByUs) {
      console.log(`Stopping Postgres container ${name}...`)
      docker('stop', name)
    }

    if (pullRes.status !== 0) {
      console.error('Failed to pull database from production.')
      process.exit(pullRes.status ?? 1)
    }

    console.log('Successfully pulled production database into local dev DB.')
    process.exit(0)
  } finally {
    rl.close()
  }
}

let startedContainer = false

if (!isLocal) {
  console.log(`DATABASE_URL points to ${host}, skipping local Postgres start.`)
} else {
  await ensureContainerRunning()
  startedContainer = true
}

const cmdArgs = process.argv.slice(2)
if (cmdArgs.length === 0) {
  process.exit(0)
}

const stopContainer = () => {
  if (startedContainer) {
    startedContainer = false
    console.log(`\nStopping Postgres container ${name}...`)
    docker('stop', name)
  }
}

const child = spawn(cmdArgs[0], cmdArgs.slice(1), {
  stdio: 'inherit',
  env: { ...process.env, NODE_OPTIONS: '--no-deprecation' },
})

for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(sig, () => {
    child.kill(sig)
  })
}

child.on('exit', (code) => {
  stopContainer()
  process.exit(code ?? 0)
})
