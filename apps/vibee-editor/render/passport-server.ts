/**
 * THE PASSPORT, ON ITS OWN PORT.
 *
 * The render server on the VPS is a build this repository does not own, so
 * its /api/passport answers 404 and nothing here may replace it
 * (docs/vps-snapshot-2026-12-26.md). This process serves the passport's
 * routes and nothing else, beside it: the same database, the same session
 * key, the same rules -- the handlers are project-routes.ts and
 * src/passport/routes.ts, not a copy of them. The web server sends it
 * /api/passport and /api/passport/*; every other path is a 404 here.
 *
 * When this repository's render server ships to the VPS it answers the same
 * paths, and this process is switched off.
 */
import { createServer } from 'node:http'
import { Pool } from 'pg'
import { handlePassportRoute } from './src/passport/routes'
import { passportDeps, projectOwner } from './project-routes'
import { ensureAuthTables, pollRevocations } from './session-store'

const PORT = Number(process.env.PASSPORT_PORT || 8094)
/** As the render server: a sign-out reaches this process within seconds. */
const REVOCATION_POLL_MS = 5_000
/** The player's own list (src/auth/refresh-cookie.ts BASE_ALLOW_HEADERS). */
const ALLOW_HEADERS =
  'Content-Type, Authorization, X-Filename, X-Telegram-Init-Data'

for (const name of ['DATABASE_URL', 'SESSION_SIGNING_KEY'])
  if (!process.env[name]) {
    console.error(`[passport] ${name} is not set`)
    process.exit(1)
  }

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  ...(process.env.PASSPORT_DB_PLAIN === '1'
    ? {}
    : { ssl: { rejectUnauthorized: false } }),
})
pool.on('error', e => console.error('[passport] pool:', e.name))
const deps = passportDeps(projectOwner, () => pool)

const server = createServer((req, res) => {
  const path = (req.url ?? '/').split('?')[0]
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader(
    'Access-Control-Allow-Methods',
    'GET, POST, PUT, DELETE, OPTIONS'
  )
  res.setHeader('Access-Control-Allow-Headers', ALLOW_HEADERS)
  if (path === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end('{"ok":true,"service":"t27-passport"}')
    return
  }
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Max-Age', '86400')
    res.writeHead(204)
    res.end()
    return
  }
  handlePassportRoute(req, res, deps).then(
    done => {
      if (done) return
      res.writeHead(404, { 'Content-Type': 'application/json' })
      res.end('{"ok":false,"error":"not_found"}')
    },
    e => {
      console.error('[passport] failed:', (e as Error)?.name ?? 'Error')
      if (!res.headersSent) res.writeHead(500)
      res.end()
    }
  )
})

/** Fails closed: no list of revoked sessions, no server. */
async function start(): Promise<void> {
  await ensureAuthTables(pool)
  await pollRevocations(pool)
  setInterval(() => {
    void pollRevocations(pool).catch(() =>
      console.error('[passport] revocation sync failed')
    )
  }, REVOCATION_POLL_MS).unref()
  server.listen(PORT, '0.0.0.0', () =>
    console.log(`[passport] on ${PORT}, released: ${deps.released()}`)
  )
}

start().catch(e => {
  console.error('[passport] did not start:', (e as Error)?.name ?? 'Error')
  process.exit(1)
})
