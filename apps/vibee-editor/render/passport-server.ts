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
 * It also serves /api/agent/keys, where a person issues the key their own agent
 * connects to /mcp with. The render server on the VPS takes only a Mini App
 * signature there, so nobody signed in on the web could connect an agent. Here
 * either proof of a present person will do: that signature or a live app
 * session. An agent key is neither, so a key still cannot mint another.
 *
 * And two more doors for the same reason: /api/onboarding/*, where people stand
 * on the welcome road (src/onboarding/), and /mcp, a gate that passes every call
 * to the render server and adds the tools written after its build.
 *
 * And /api/rooms, a chat of several people and agents (src/rooms/rooms.ts).
 * And /api/files, the shelf of files on this server (src/files/shelf.ts).
 * And /api/replies, answers that wait for a press (src/replies/replies.ts).
 * And /api/voiceover, my voice over my film (src/voiceover/voiceover.ts).
 * And /api/invite with /i/<code>, who brought whom (src/invite/invite.ts).
 * And /api/promo, the factory of promotion (src/promo/promo.ts).
 * And /api/chats, what was made in a chat, kept (src/chats/chats.ts).
 *
 * And /api/crew, a line to Hermes or DSH, admins only (src/crew/routes.ts).
 *
 * When this repository's render server ships to the VPS it answers the same
 * paths, and this process is switched off.
 */
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http'
import { Pool } from 'pg'
import { verifiedTelegramId } from './auth'
import { serveAgentKeys } from './src/agent/agent-keys'
import { withBrowser } from './src/crew/browser-hand'
import { withShelf } from './src/crew/hand-over'
import { crewDoor, handleCrew } from './src/crew/routes'
import { resumeRuns } from './src/crew/runs'
import { handlePassportRoute } from './src/passport/routes'
import { handleMcp } from './src/onboarding/mcp-gate'
import { handleRoad } from './src/onboarding/routes'
import { ensureTables as ensureRooms, handleRooms } from './src/rooms/rooms'
import { queenTick } from './src/rooms/queen'
import { partsDoor } from './src/rooms/parts'
import { handleChats } from './src/chats/chats'
import { FILE_MAX } from '../packages/vibee-atoms/src/file-shelf'
import { resolveFinalUrl } from './src/agent/web-guard'
import { handleFiles, keep, type ShelfDeps } from './src/files/shelf'
import { handleVoice } from './src/voiceover/voiceover'
import { handleReplies, replyTick } from './src/replies/replies'
import { replyTelegram } from './src/replies/telegram'
import { handleFace } from './src/faces/faces'
import { handleInvite, inviteView } from './src/invite/invite'
import { downloadBoundedMediaToFile } from './src/lib/remoteMediaDuration'
import { TICK_S } from '../packages/vibee-atoms/src/promo-factory'
import { tellPerson } from './src/onboarding/calls'
import { instagramOf } from './src/promo/instagram'
import { handlePromo, isPromoManager, promoTick } from './src/promo/promo'
import { telegramOf } from './src/promo/telegram'
import { passportDeps, projectOwner } from './project-routes'
import { ensureAuthTables, pollRevocations } from './session-store'

const PORT = Number(process.env.PASSPORT_PORT || 8094)
/** As the render server: a sign-out reaches this process within seconds. */
const REVOCATION_POLL_MS = 5_000
/** The player's own list (src/auth/refresh-cookie.ts BASE_ALLOW_HEADERS). */
const ALLOW_HEADERS =
  'Content-Type, Authorization, X-Filename, X-Telegram-Init-Data, X-Agent-Key, X-Api-Key'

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
const road = { db: pool, who: projectOwner, isAdmin: deps.isAdmin }
const files: ShelfDeps = {
  db: pool,
  who: projectOwner,
  reach: async (url, to) => {
    const target = await resolveFinalUrl(url)
    if (!target.ok) throw new Error(target.reason)
    await downloadBoundedMediaToFile(target.url, to, {
      maxBytes: FILE_MAX,
      timeoutMs: 300_000,
    })
  },
}
const promo = {
  ...road,
  telegram: telegramOf(pool),
  instagram: instagramOf(pool),
  tell: (who: string, text: string) => tellPerson(pool, who, () => ({ text })),
}
const replies = {
  ...road,
  telegram: replyTelegram(pool),
  think: (text: string) => crewDoor({ do: 'think', text, model: 'auto' }),
  tell: promo.tell,
  code: async (who: string) => (await inviteView(pool, who)).code,
  may: async (who: string) =>
    (await deps.isAdmin(who)) ||
    (await isPromoManager(pool, who).catch(() => false)),
}
/** The render server in the same docker network. */
const upstream = process.env.RENDER_UPSTREAM || 'http://t27ai-render:8080'

/** Skills, jobs and tools for the chats, each with the rights of who asks. */
const roomParts = partsDoor(
  upstream,
  process.env.AGENT_MODELS || 'http://127.0.0.1:8093/api/agent/models'
)

/** The hands with everything they need: the owner's browser, and a way for a file to the owner. */
const hands = withShelf(
  withBrowser(crewDoor, { upstream, key: process.env.RENDER_API_KEY ?? '' }),
  async (owner, name, body) =>
    (
      await keep(
        files,
        owner,
        name,
        (async function* () {
          yield body
        })()
      )
    ).url
)

const isKeysPath = (path: string) =>
  path === '/api/agent/keys' || /^\/api\/agent\/keys\/[\w-]{1,64}$/.test(path)

async function keysRoute(
  req: IncomingMessage,
  res: ServerResponse
): Promise<boolean> {
  const owner = projectOwner(req)
  if (owner) {
    await serveAgentKeys(req, res, owner, pool)
    return true
  }
  res.writeHead(401, { 'Content-Type': 'application/json' })
  res.end(
    '{"error":"unauthorized","detail":"sign in with Telegram: a Mini App signature or a live session"}'
  )
  return true
}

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
  const route = isKeysPath(path)
    ? keysRoute(req, res)
    : path === '/mcp' || path.startsWith('/mcp/')
      ? handleMcp(req, res, { ...road, upstream, promo, files }).then(
          () => true
        )
      : path.startsWith('/api/onboarding/')
        ? handleRoad(req, res, road)
        : path === '/api/rooms' || path.startsWith('/api/rooms/')
          ? handleRooms(req, res, {
              ...road,
              signed: verifiedTelegramId,
              door: crewDoor,
              parts: roomParts,
            })
          : path === '/api/files' || path.startsWith('/api/files/')
            ? handleFiles(req, res, files)
            : path === '/api/voiceover' || path.startsWith('/api/voiceover/')
              ? handleVoice(req, res, { db: pool, who: projectOwner, files })
              : path === '/api/replies' || path.startsWith('/api/replies/')
                ? handleReplies(req, res, replies)
                : path.startsWith('/api/face/')
                  ? handleFace(req, res, { db: pool })
                  : path === '/api/invite' ||
                      path.startsWith('/api/invite/') ||
                      path.startsWith('/i/')
                    ? handleInvite(req, res, road)
                    : path === '/api/promo' || path.startsWith('/api/promo/')
                      ? handlePromo(req, res, promo)
                      : path === '/api/chats'
                        ? handleChats(req, res, road)
                        : path === '/api/crew'
                          ? handleCrew(req, res, { ...road, door: hands })
                          : handlePassportRoute(req, res, deps)
  route.then(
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
  // The clock of the factory; a turn that is still going is not joined by another.
  let turning = false
  setInterval(() => {
    if (turning) return
    turning = true
    void promoTick(promo)
      .catch(e => console.error('[promo] failed:', (e as Error)?.name))
      .finally(() => (turning = false))
  }, TICK_S * 1000).unref()
  let looking = false
  setInterval(() => {
    if (looking) return
    looking = true
    void replyTick(replies)
      .catch(e => console.error('[replies] failed:', (e as Error)?.name))
      .finally(() => (looking = false))
  }, TICK_S * 1000).unref()
  await resumeRuns({ db: pool, door: hands }).catch(e =>
    console.error('[runs] not resumed:', (e as Error)?.name ?? 'Error')
  )
  // QUEEN looks by herself. The timer only knocks: the database says whether a look is due.
  const queen = () =>
    ensureRooms(pool)
      .then(() => queenTick(pool))
      .catch(e => console.error('[queen]', (e as Error)?.name ?? 'Error'))
  setInterval(queen, 60_000).unref() // t27-plumbing: how often the clock knocks; the pace is TICK_MIN
  server.listen(PORT, '0.0.0.0', () =>
    console.log(`[passport] on ${PORT}, released: ${deps.released()}`)
  )
}

start().catch(e => {
  console.error('[passport] did not start:', (e as Error)?.name ?? 'Error')
  process.exit(1)
})
