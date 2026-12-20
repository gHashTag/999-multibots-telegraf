import {
  askForInput,
  pendingInput,
  waitForTyped,
} from './src/browser/input-request'
import { describe, it, expect, beforeEach } from 'vitest'
import {
  handleBrowser,
  isBrowserPath,
  type BrowserDeps,
} from './src/browser/routes'
import {
  firstMapping,
  driverFromEnv,
  dockerDriver,
  fixedDriver,
  pickMuxPort,
  MUX_PORT_MIN,
  MUX_PORT_MAX,
  PROFILE_PATH,
  STOP_GRACE_SECONDS,
  type PodDriver,
} from './src/browser/pod-driver'
import {
  resetBrowserSessionsCache,
  type Queryable,
} from './src/browser/sessions'
import { resetBrowserProfilesCache } from './src/browser/profiles'
import { resetStripMemory, type StripIo } from './src/browser/tab-strip'
import type { CdpTarget } from './src/browser/cdp'

/**
 * THE BROKER IS THE ONLY DOOR TO SOMEBODY'S LOGGED-IN BROWSER.
 *
 * Each test below pins a property whose failure is not a bug report but an
 * incident:
 *
 * - an unsigned caller getting a browser is one person reading another's mail;
 * - a pod address or the admin token reaching a client is a signed-in browser
 *   left addressable on the internet;
 * - a second POST starting a second pod strands the first, and an orphan pod
 *   is a browser nobody watches that still holds live sessions at ~743 MiB;
 * - a row that says "live" about a dead pod makes the mini app show a viewer
 *   onto nothing, and makes "do I have a browser" answer yes forever.
 *
 * The fake pool below implements the statements the module actually issues,
 * including ON CONFLICT upsert semantics. A fake that answered whatever made
 * the test pass would be testing itself.
 */

interface Row {
  telegram_id: string
  session_id: string
  pod_id: string | null
  endpoint: string | null
  state: string
  view_token: string
  admin_token: string
  last_seen_at: number
}

function fakePool(): Queryable & {
  rows: Map<string, Row>
  profiles: Map<string, string>
  statements: string[]
} {
  const rows = new Map<string, Row>()
  const profiles = new Map<string, string>()
  const statements: string[] = []
  return {
    rows,
    profiles,
    statements,
    async query(sql: string, params: unknown[] = []) {
      const s = sql.trim().toUpperCase()
      statements.push(s.replace(/\s+/g, ' ').slice(0, 60))
      if (s.startsWith('CREATE TABLE')) return { rows: [] }
      if (s.startsWith('CREATE UNIQUE INDEX')) return { rows: [] }
      if (s.startsWith('ALTER TABLE')) return { rows: [] }

      /*
       * The profile table is modelled separately and honestly, including
       * ON CONFLICT DO NOTHING: a fake that minted a fresh profile on every
       * call would hide the one bug that matters here -- a second profile
       * for the same person, which reads as "my logins are gone".
       */
      if (s.includes('BROWSER_PROFILES')) {
        const who = String(params[0])
        if (s.startsWith('INSERT')) {
          const wanted = String(params[1])
          /*
           * UNIQUE(profile_id) is modelled, because Postgres enforces it and
           * a fake that did not would pass a collision that the real database
           * rejects -- two people pointed at one pile of cookies.
           */
          /*
           * The conflict ACTION is read from the statement, not assumed.
           * A fake that always kept the first value passed a mutation that
           * changed DO NOTHING into DO UPDATE -- which in Postgres rewrites
           * the profile id on every visit and loses the person's logins.
           */
          const overwrites = s.includes('DO UPDATE')
          if (!profiles.has(who) || overwrites) {
            for (const [owner, id] of profiles) {
              if (id === wanted && owner !== who) {
                throw new Error(
                  'duplicate key value violates unique constraint ' +
                    '"browser_profiles_profile_id_key"'
                )
              }
            }
            profiles.set(who, wanted)
          }
          return { rows: [] }
        }
        if (s.startsWith('UPDATE') || s.startsWith('SELECT')) {
          const id = profiles.get(who)
          return { rows: id ? [{ profile_id: id }] : [] }
        }
        if (s.startsWith('DELETE')) {
          profiles.delete(who)
          return { rows: [] }
        }
      }
      if (s.startsWith('SELECT')) {
        /*
         * Two readers, two keys: the broker looks a person up, the proxy
         * looks a session id up. A fake that answered both from the same key
         * would hide a real mix-up between them.
         */
        const bySession = s.includes('WHERE SESSION_ID')
        const want = String(params[0])
        const row = bySession
          ? [...rows.values()].find(r => r.session_id === want)
          : rows.get(want)
        return { rows: row ? [{ ...row } as Record<string, unknown>] : [] }
      }
      if (s.startsWith('INSERT')) {
        const [id, session, pod, endpoint, state, view, admin] =
          params as string[]
        rows.set(id, {
          telegram_id: id,
          session_id: session,
          pod_id: (pod as string | null) ?? null,
          endpoint: (endpoint as string | null) ?? null,
          state,
          view_token: view,
          admin_token: admin,
          last_seen_at: Date.now(),
        })
        return { rows: [] }
      }
      if (s.startsWith('UPDATE')) {
        const row = rows.get(String(params[0]))
        if (row) row.last_seen_at = Date.now()
        return { rows: [] }
      }
      if (s.startsWith('DELETE')) {
        rows.delete(String(params[0]))
        return { rows: [] }
      }
      throw new Error(`fake pool got a statement it does not model: ${sql}`)
    },
  }
}

function fakeDriver(over: Partial<PodDriver> = {}) {
  const started: string[] = []
  const stopped: string[] = []
  const wiped: string[] = []
  const profilesSeen: string[] = []
  const living = new Set<string>()
  const driver: PodDriver & {
    started: string[]
    stopped: string[]
    wiped: string[]
    profilesSeen: string[]
    living: Set<string>
  } = {
    name: 'fake',
    started,
    stopped,
    wiped,
    profilesSeen,
    living,
    async start(input) {
      const podId = `pod-${input.sessionId}`
      started.push(podId)
      profilesSeen.push(input.profileId)
      living.add(podId)
      return { podId, endpoint: '127.0.0.1:32768' }
    },
    async wipeProfile(profileId) {
      wiped.push(profileId)
    },
    async stop(podId) {
      stopped.push(podId)
      living.delete(podId)
    },
    async alive(podId) {
      return living.has(podId)
    },
    ...over,
  }
  return driver
}

/** Shared so two callers in one test cannot be handed the same "random" id. */
function tokenFactory() {
  let n = 0
  return () => `tok${++n}`
}

function deps(
  over: Partial<BrowserDeps> & {
    pool?: ReturnType<typeof fakePool>
    tokens?: () => string
  } = {}
) {
  const pool = over.pool || fakePool()
  const driver = over.driver || fakeDriver()
  const newToken = over.tokens || tokenFactory()
  const sent: Array<{ to: string; text: string; markup?: unknown }> = []
  const d: BrowserDeps = {
    getPool: async () => pool,
    identity: () => 'tg-900000001',
    driver,
    newToken,
    actor: () => 'person',
    announcer: {
      async send(to, text, markup) {
        sent.push({ to, text, markup })
      },
    },
    ...over,
  }
  return { d, pool, sent, driver: driver as ReturnType<typeof fakeDriver> }
}

beforeEach(() => {
  resetBrowserSessionsCache()
  resetBrowserProfilesCache()
})

describe('which paths the broker owns', () => {
  it('claims its own path and nothing near it', () => {
    expect(isBrowserPath('/api/browser/session')).toBe(true)
    expect(isBrowserPath('/api/browser/sessions')).toBe(false)
    expect(isBrowserPath('/api/browser')).toBe(false)
  })
})

describe('no identity, no browser', () => {
  it('refuses an unsigned caller AND starts nothing', async () => {
    const { d, driver } = deps({ identity: () => null })
    const out = await handleBrowser(
      { url: '/api/browser/session', method: 'POST' },
      d
    )
    expect(out.status).toBe(401)
    /* The refusal is worthless if a pod was started on the way to it. */
    expect(driver.started).toEqual([])
  })
})

describe('what the client is told', () => {
  it('hands back a path through us, never the pod address or admin token', async () => {
    const { d, driver } = deps()
    const out = await handleBrowser(
      { url: '/api/browser/session', method: 'POST' },
      d
    )
    expect(out.status).toBe(201)
    expect(String(out.body.viewUrl)).toMatch(/^\/live\/tok1\?t=tok2$/)

    const serialized = JSON.stringify(out.body)
    expect(serialized).not.toContain('127.0.0.1')
    expect(serialized).not.toContain('32768')
    expect(serialized).not.toContain(driver.started[0])
    /* tok3 is the admin token: it must not have left the server. */
    expect(serialized).not.toContain('tok3')
  })
})

describe('pressing the button twice', () => {
  it('reuses the live pod instead of stranding it', async () => {
    const { d, driver } = deps()
    const first = await handleBrowser(
      { url: '/api/browser/session', method: 'POST' },
      d
    )
    const second = await handleBrowser(
      { url: '/api/browser/session', method: 'POST' },
      d
    )
    expect(driver.started).toHaveLength(1)
    expect(second.status).toBe(200)
    expect(second.body.sessionId).toBe(first.body.sessionId)
  })

  it('starts a fresh pod when the recorded one has died', async () => {
    const { d, driver } = deps()
    await handleBrowser({ url: '/api/browser/session', method: 'POST' }, d)
    driver.living.clear() // the pod was reaped behind our back

    const again = await handleBrowser(
      { url: '/api/browser/session', method: 'POST' },
      d
    )
    expect(again.status).toBe(201)
    expect(driver.started).toHaveLength(2)
    expect(again.body.sessionId).not.toBe('tok1')
  })
})

describe('telling the person their browser started', () => {
  const open = (d: BrowserDeps) =>
    handleBrowser({ url: '/api/browser/session', method: 'POST' }, d)

  it('ANNOUNCES a browser an agent started', async () => {
    /*
     * The mini app only notices an agent while it is open. With the app
     * closed -- most of the time, on a phone -- this message is the only
     * thing standing between an agent working in somebody's accounts and
     * them never learning of it.
     */
    const { d, sent } = deps({ actor: () => 'agent' })
    await open(d)
    expect(sent).toHaveLength(1)
    expect(sent[0].to).toBe('tg-900000001')
    /*
     * The SHAPE, not just the address. Telegram rejects any other key, and
     * the button would vanish with nothing said -- a mutation renaming
     * `inline_keyboard` survived a test that only looked for the URL.
     */
    const markup = sent[0].markup as {
      inline_keyboard?: Array<
        Array<{ text?: string; url?: string; web_app?: { url?: string } }>
      >
    }
    expect(Array.isArray(markup.inline_keyboard)).toBe(true)
    const button = markup.inline_keyboard![0][0]
    /*
     * A web_app button, not a url one: a url button opens the phone's own
     * browser, where the person is not signed in and sees nothing
     * (owner, 2026-09-22). The mini app arrives signed.
     */
    expect(button.url).toBeUndefined()
    expect(button.web_app?.url).toContain('/browser')
    expect(button.text).toBeTruthy()
  })

  it('SAYS NOTHING when the person started it themselves', async () => {
    /* A message one second after they pressed the button is how a channel
     * gets muted, taking the one message that mattered with it. */
    const { d, sent } = deps({ actor: () => 'person' })
    await open(d)
    expect(sent).toEqual([])
  })

  it('does not announce a browser that was already running', async () => {
    const { d, sent } = deps({ actor: () => 'agent' })
    await open(d)
    await open(d)
    expect(sent).toHaveLength(1)
  })

  it('still opens the browser when Telegram refuses', async () => {
    const { d, driver } = deps({
      actor: () => 'agent',
      announcer: {
        async send() {
          throw new Error('bot was blocked by the user')
        },
      },
    })
    const out = await open(d)
    /* They asked for a browser, not for a notification. */
    expect(out.status).toBe(201)
    expect(driver.started).toHaveLength(1)
  })
})

describe('what counts as using the browser', () => {
  it('A STATUS POLL IS NOT USE', async () => {
    /*
     * The mini app asks this route every ten seconds to notice an agent
     * starting work. If that marked the session as used, no pod would ever
     * go idle and the reaper would have nothing to do -- ~743 MiB held per
     * person for as long as they have the app open.
     */
    const { d, pool } = deps()
    await handleBrowser({ url: '/api/browser/session', method: 'POST' }, d)
    pool.statements.length = 0

    await handleBrowser({ url: '/api/browser/session', method: 'GET' }, d)
    const touched = pool.statements.filter(
      s => s.startsWith('UPDATE BROWSER_SESSIONS') && s.includes('LAST_SEEN_AT')
    )
    expect(touched).toEqual([])
  })

  it('but opening one is', async () => {
    /* Negative control: the check above must not pass by touching nothing. */
    const { d, pool } = deps()
    await handleBrowser({ url: '/api/browser/session', method: 'POST' }, d)
    pool.statements.length = 0

    await handleBrowser({ url: '/api/browser/session', method: 'POST' }, d)
    const touched = pool.statements.filter(
      s => s.startsWith('UPDATE BROWSER_SESSIONS') && s.includes('LAST_SEEN_AT')
    )
    expect(touched.length).toBeGreaterThan(0)
  })
})

describe('a row is a claim, not a fact', () => {
  it('reports "none" rather than a viewer onto a dead pod', async () => {
    const { d, driver, pool } = deps()
    await handleBrowser({ url: '/api/browser/session', method: 'POST' }, d)
    driver.living.clear()

    const out = await handleBrowser(
      { url: '/api/browser/session', method: 'GET' },
      d
    )
    expect(out.body).toEqual({ ok: true, state: 'none' })
    /* And the stale row is gone, so the next question is answered honestly. */
    expect(pool.rows.size).toBe(0)
  })

  it('answers "none" for somebody who never opened one', async () => {
    const { d } = deps()
    const out = await handleBrowser(
      { url: '/api/browser/session', method: 'GET' },
      d
    )
    expect(out.body).toEqual({ ok: true, state: 'none' })
  })
})

describe('the kill switch', () => {
  it('stops the pod and forgets the row', async () => {
    const { d, driver, pool } = deps()
    await handleBrowser({ url: '/api/browser/session', method: 'POST' }, d)
    const podId = driver.started[0]

    const out = await handleBrowser(
      { url: '/api/browser/session', method: 'DELETE' },
      d
    )
    expect(out.status).toBe(200)
    expect(driver.stopped).toEqual([podId])
    expect(pool.rows.size).toBe(0)
  })

  it('still forgets the row when the driver refuses to stop', async () => {
    const angry = fakeDriver({
      async stop() {
        throw new Error('platform is having a day')
      },
    })
    const { d, pool } = deps({ driver: angry })
    await handleBrowser({ url: '/api/browser/session', method: 'POST' }, d)

    const out = await handleBrowser(
      { url: '/api/browser/session', method: 'DELETE' },
      d
    )
    /* A person asking to shut their browser down must never be told no. */
    expect(out.status).toBe(200)
    expect(pool.rows.size).toBe(0)
  })
})

describe('when the pod will not start', () => {
  it('reports the failure and leaves no row claiming a browser', async () => {
    const broken = fakeDriver({
      async start() {
        throw new Error('no capacity')
      },
    })
    const { d, pool } = deps({ driver: broken })
    const out = await handleBrowser(
      { url: '/api/browser/session', method: 'POST' },
      d
    )
    expect(out.status).toBe(502)
    expect(pool.rows.size).toBe(0)
  })
})

describe('a deployment that cannot run pods', () => {
  it('says so plainly instead of failing deeper', async () => {
    const { d, pool } = deps({ driver: null })
    const out = await handleBrowser(
      { url: '/api/browser/session', method: 'POST' },
      d
    )
    expect(out.status).toBe(503)
    expect(out.body.state).toBe('unavailable')
    /* Nothing was written: there is no browser to remember. */
    expect(pool.rows.size).toBe(0)
  })

  it('hands out a provisioned pod where the platform cannot make one', async () => {
    /*
     * platform is this project's hosting and has no API to start a machine
     * per visit. The seam still holds: a different driver, same broker.
     */
    const exec = async () => ({ stdout: '' })
    const d = driverFromEnv(
      {
        BROWSER_POD_DRIVER: 'fixed',
        BROWSER_POD_ENDPOINT: 'https://pod.example.com/',
      },
      exec
    )!
    expect(d.name).toBe('fixed')
    const pod = await d.start({
      sessionId: 's1',
      profileId: 'p1',
      viewToken: 'v',
      adminToken: 'a',
    })
    /* The scheme and the trailing slash would break the proxy's host:port. */
    expect(pod.endpoint).toBe('pod.example.com')
  })

  it('refuses to be "fixed" with nowhere to point', () => {
    const exec = async () => ({ stdout: '' })
    expect(driverFromEnv({ BROWSER_POD_DRIVER: 'fixed' }, exec)).toBeNull()
  })

  it('will not pretend it forgot somebody it cannot reach', async () => {
    /*
     * Saying "wiped" about a profile on a service this process cannot touch
     * would be the worst kind of lie: the person believes they are signed
     * out everywhere, and they are not.
     */
    const d = fixedDriver({ endpoint: 'pod.example.com' })
    await expect(d.wipeProfile('p1')).rejects.toThrow(/cannot wipe/)
  })

  it('picks the docker driver only when asked for it by name', () => {
    const exec = async () => ({ stdout: '' })
    expect(driverFromEnv({}, exec)).toBeNull()
    expect(driverFromEnv({ BROWSER_POD_DRIVER: '' }, exec)).toBeNull()
    expect(driverFromEnv({ BROWSER_POD_DRIVER: 'fly' }, exec)).toBeNull()
    expect(driverFromEnv({ BROWSER_POD_DRIVER: 'Docker' }, exec)?.name).toBe(
      'docker'
    )
  })
})

describe('what the docker driver actually runs', () => {
  it('passes the view token as the person password and never the admin one', async () => {
    const calls: string[][] = []
    const exec = async (_file: string, args: string[]) => {
      calls.push(args)
      return { stdout: args[0] === 'port' ? '0.0.0.0:32768\n' : '' }
    }
    const driver = driverFromEnv({ BROWSER_POD_DRIVER: 'docker' }, exec)!
    const pod = await driver.start({
      sessionId: 's1',
      viewToken: 'watch-me',
      adminToken: 'never-leaves',
    })
    expect(pod.endpoint).toBe('127.0.0.1:32768')

    const run = calls.find(a => a[0] === 'run')!.join(' ')
    expect(run).toContain('NEKO_MEMBER_MULTIUSER_USER_PASSWORD=watch-me')
    expect(run).toContain('NEKO_MEMBER_MULTIUSER_ADMIN_PASSWORD=never-leaves')
    /* Port 0: the host picks a free one, so two sessions cannot collide. */
    expect(run).toContain('-p 0:8080')
  })

  it('publishes a media port unchanged and tells the pod to advertise it', async () => {
    /*
     * Without this the picture never arrives. Measured 2026-09-20: the pod
     * offered candidates on its container address and neko logged
     * "ICE connection state changed: failed". The number must be identical
     * inside and out, because the number is what the candidate carries.
     */
    const calls: string[][] = []
    const exec = async (_f: string, args: string[]) => {
      calls.push(args)
      return { stdout: args[0] === 'port' ? '0.0.0.0:32768\n' : '' }
    }
    const driver = dockerDriver({ exec, random: () => 0.5 })
    await driver.start({ sessionId: 's3', viewToken: 'v', adminToken: 'a' })

    const run = calls.find(a => a[0] === 'run')!
    const mux = pickMuxPort(() => 0.5)
    expect(run.join(' ')).toContain(`NEKO_WEBRTC_UDPMUX=${mux}`)
    expect(run.join(' ')).toContain(`NEKO_WEBRTC_TCPMUX=${mux}`)
    expect(run.join(' ')).toContain('NEKO_WEBRTC_NAT1TO1=127.0.0.1')
    expect(run.join(' ')).toContain(`-p ${mux}:${mux}/udp`)
  })

  it("mounts the person's profile where Chromium actually keeps it", async () => {
    const calls: string[][] = []
    const exec = async (_f: string, args: string[]) => {
      calls.push(args)
      return { stdout: args[0] === 'port' ? '0.0.0.0:32768\n' : '' }
    }
    const driver = dockerDriver({ exec })
    await driver.start({
      sessionId: 's4',
      profileId: 'prof-xyz',
      viewToken: 'v',
      adminToken: 'a',
    })
    const run = calls.find(a => a[0] === 'run')!.join(' ')
    expect(run).toContain(`browser-profile-prof-xyz:${PROFILE_PATH}`)
  })

  it('shuts the browser down before removing it, or the logins are lost', async () => {
    /*
     * `docker rm -f` is SIGKILL, and Chromium writes session cookies on a
     * clean exit. Killing it loses exactly what the profile exists to keep.
     */
    const calls: string[][] = []
    const exec = async (_f: string, args: string[]) => {
      calls.push(args)
      return { stdout: '' }
    }
    await dockerDriver({ exec }).stop('browser-s5')
    const verbs = calls.map(a => a[0])
    expect(verbs).toEqual(['stop', 'rm'])
    expect(calls[0]).toContain(String(STOP_GRACE_SECONDS))
  })

  it('wipes a profile by removing its volume', async () => {
    const calls: string[][] = []
    const exec = async (_f: string, args: string[]) => {
      calls.push(args)
      return { stdout: '' }
    }
    await dockerDriver({ exec }).wipeProfile('prof-xyz')
    expect(calls[0]).toEqual(['volume', 'rm', '-f', 'browser-profile-prof-xyz'])
  })

  it('keeps the media port inside the range it publishes from', () => {
    expect(pickMuxPort(() => 0)).toBe(MUX_PORT_MIN)
    expect(pickMuxPort(() => 0.999999)).toBe(MUX_PORT_MAX)
    for (const r of [0.1, 0.42, 0.77]) {
      const p = pickMuxPort(() => r)
      expect(p).toBeGreaterThanOrEqual(MUX_PORT_MIN)
      expect(p).toBeLessThanOrEqual(MUX_PORT_MAX)
    }
  })

  it('refuses a pod that published no port, and does not leave it running', async () => {
    const calls: string[][] = []
    const exec = async (_file: string, args: string[]) => {
      calls.push(args)
      return { stdout: '' } // `docker port` says nothing
    }
    const driver = driverFromEnv({ BROWSER_POD_DRIVER: 'docker' }, exec)!
    await expect(
      driver.start({ sessionId: 's2', viewToken: 'v', adminToken: 'a' })
    ).rejects.toThrow(/published no port/)
    /* A started-but-unreachable pod is an orphan; it has to be torn down. */
    expect(calls.some(a => a[0] === 'rm' && a.includes('browser-s2'))).toBe(
      true
    )
  })
})

describe('the profile outlives the visit', () => {
  const open = (d: BrowserDeps) =>
    handleBrowser({ url: '/api/browser/session', method: 'POST' }, d)
  const close = (d: BrowserDeps) =>
    handleBrowser({ url: '/api/browser/session', method: 'DELETE' }, d)
  const forget = (d: BrowserDeps) =>
    handleBrowser({ url: '/api/browser/profile', method: 'DELETE' }, d)

  it('hands the same profile to the second visit as to the first', async () => {
    /*
     * This IS the feature. A different profile the second time is an empty
     * browser, and to the person that reads as "my logins are gone".
     */
    const { d, driver } = deps()
    await open(d)
    await close(d)
    await open(d)
    expect(driver.profilesSeen).toHaveLength(2)
    expect(driver.profilesSeen[0]).toBe(driver.profilesSeen[1])
  })

  it('never hands one person another person’s profile', async () => {
    const pool = fakePool()
    const driver = fakeDriver()
    const tokens = tokenFactory()
    const a = deps({ pool, driver, tokens, identity: () => 'tg-900000001' }).d
    const b = deps({ pool, driver, tokens, identity: () => 'tg-900000002' }).d
    await open(a)
    await open(b)
    expect(driver.profilesSeen[0]).not.toBe(driver.profilesSeen[1])
  })

  it('closing the browser keeps the logins', async () => {
    const { d, driver, pool } = deps()
    await open(d)
    await close(d)
    /* The session is gone; the disk is not. */
    expect(pool.rows.size).toBe(0)
    expect(pool.profiles.size).toBe(1)
    expect(driver.wiped).toEqual([])
  })

  it('two taps at once mint one profile, not two', async () => {
    const { d, driver } = deps()
    await Promise.all([open(d), open(d)])
    const seen = new Set(driver.profilesSeen)
    expect(seen.size).toBe(1)
  })
})

describe('forget me', () => {
  const open = (d: BrowserDeps) =>
    handleBrowser({ url: '/api/browser/session', method: 'POST' }, d)
  const forget = (d: BrowserDeps) =>
    handleBrowser({ url: '/api/browser/profile', method: 'DELETE' }, d)

  it('stops the pod and wipes the disk', async () => {
    const { d, driver, pool } = deps()
    await open(d)
    const profileId = driver.profilesSeen[0]

    const out = await forget(d)
    expect(out.status).toBe(200)
    expect(out.body.wiped).toBe(true)
    /* Stopped FIRST: wiping under a running browser races its own writes. */
    expect(driver.stopped).toHaveLength(1)
    expect(driver.wiped).toEqual([profileId])
    expect(pool.profiles.size).toBe(0)
    expect(pool.rows.size).toBe(0)
  })

  it('keeps the profile findable when the wipe fails', async () => {
    const stubborn = fakeDriver({
      async wipeProfile() {
        throw new Error('volume in use')
      },
    })
    const { d, pool } = deps({ driver: stubborn })
    await open(d)

    const out = await forget(d)
    expect(out.status).toBe(502)
    /* Still named, so it can be retried -- not a nameless pile of cookies. */
    expect(pool.profiles.size).toBe(1)
  })

  it('is calm about somebody who never had one', async () => {
    const { d, driver } = deps()
    const out = await forget(d)
    expect(out.status).toBe(200)
    expect(driver.wiped).toEqual([])
  })

  it('refuses anything but DELETE on that door', async () => {
    const { d } = deps()
    const out = await handleBrowser(
      { url: '/api/browser/profile', method: 'POST' },
      d
    )
    expect(out.status).toBe(405)
  })
})

describe('reading the published port out of docker', () => {
  it('takes the first usable mapping', () => {
    expect(firstMapping('0.0.0.0:32768\n:::32768\n')).toBe('127.0.0.1:32768')
  })

  it('refuses to invent an address when nothing was published', () => {
    expect(firstMapping('')).toBeNull()
    expect(firstMapping('\n  \n')).toBeNull()
    expect(firstMapping('garbage without a port')).toBeNull()
  })
})

describe('the person types from their own keyboard (/api/browser/type)', () => {
  /*
   * Owner, 2026-09-22: signing in through the video stream was too hard on a
   * phone. The app's own field types into the focused field of THEIR
   * browser -- the person's door only, and the text is never kept.
   */
  const SECRET = 'hunter2-not-a-real-password' // secret-guard-ok: a made-up test string, never a credential
  const typing = (
    focus = {
      host: 'accounts.example.com',
      field: 'password',
      label: 'Password',
    }
  ) => {
    const typed: Array<{ text: string; enter: boolean }> = []
    return {
      typed,
      io: {
        focus: async () => focus,
        insert: async (_: string, text: string, enter: boolean) => {
          typed.push({ text, enter })
        },
      },
    }
  }
  /* A live browser, as the broker would have left it (with its CDP address). */
  const open = async (d: BrowserDeps) => {
    const pool = (await d.getPool()) as unknown as ReturnType<typeof fakePool>
    pool.rows.set('tg-900000001', {
      telegram_id: 'tg-900000001',
      session_id: 'tok-live',
      pod_id: 'pod-live',
      endpoint: '127.0.0.1:32768',
      cdp_endpoint: '127.0.0.1:9222',
      state: 'live',
      view_token: 'v',
      admin_token: 'a',
      last_seen_at: Date.now(),
    } as never)
  }
  const post = (d: BrowserDeps, body: unknown) =>
    handleBrowser(
      { url: '/api/browser/type', method: 'POST' },
      { ...d, readBody: async () => JSON.stringify(body) }
    )

  it('says where the text would land, before anything is sent', async () => {
    const t = typing()
    const { d } = deps({ typeIo: t.io })
    await open(d)
    const out = await handleBrowser(
      { url: '/api/browser/type', method: 'GET' },
      d
    )
    expect(out.status).toBe(200)
    expect(
      (out.body as { focus: { host: string; field: string } }).focus
    ).toMatchObject({
      host: 'accounts.example.com',
      field: 'password',
    })
    expect(t.typed).toEqual([])
  })

  it('types it, and the answer never carries the text', async () => {
    const t = typing()
    const { d } = deps({ typeIo: t.io })
    await open(d)
    const out = await post(d, { text: SECRET, enter: true })
    expect(out.status).toBe(200)
    expect(t.typed).toEqual([{ text: SECRET, enter: true }])
    expect(JSON.stringify(out.body)).not.toContain(SECRET)
    expect((out.body as { typed: number }).typed).toBe(SECRET.length)
  })

  it('REFUSES an agent key, and types nothing', async () => {
    const t = typing()
    const { d } = deps({ typeIo: t.io, actor: () => 'agent' })
    await open(d)
    const out = await post(d, { text: SECRET })
    expect(out.status).toBe(403)
    expect(t.typed).toEqual([])
  })

  it('types nowhere when no field has focus', async () => {
    const t = typing({ host: 'example.com', field: 'none', label: '' })
    const { d } = deps({ typeIo: t.io })
    await open(d)
    const out = await post(d, { text: SECRET })
    expect(out.status).toBe(409)
    expect(t.typed).toEqual([])
  })

  it('a broken body is refused with our words, never with the text', async () => {
    const t = typing()
    const { d } = deps({ typeIo: t.io })
    await open(d)
    const long = await post(d, { text: SECRET.repeat(500) })
    expect(long.status).toBe(400)
    expect(JSON.stringify(long.body)).not.toContain(SECRET)
    const bad = await handleBrowser(
      { url: '/api/browser/type', method: 'POST' },
      { ...d, readBody: async () => `{"text":"${SECRET}"` }
    )
    expect(bad.status).toBe(400)
    expect(JSON.stringify(bad.body)).not.toContain(SECRET)
    expect(t.typed).toEqual([])
  })

  it('scrolls and presses Tab even with no field in focus, and types nothing', async () => {
    const t = typing({ host: 'gds.example.com', field: 'none', label: '' })
    const pressed: Array<[unknown, unknown]> = []
    const io = {
      ...t.io,
      press: async (_: string, key: unknown, scroll: unknown) => {
        pressed.push([key, scroll])
      },
    }
    const { d } = deps({ typeIo: io })
    await open(d)
    expect((await post({ ...d, typeIo: io }, { scroll: 'down' })).status).toBe(
      200
    )
    expect((await post({ ...d, typeIo: io }, { key: 'Tab' })).status).toBe(200)
    expect(pressed).toEqual([
      [null, 'down'],
      ['Tab', null],
    ])
    expect(t.typed).toEqual([])
  })

  it('a browser that is not running takes nothing', async () => {
    const t = typing()
    const { d } = deps({ typeIo: t.io })
    const out = await post(d, { text: SECRET })
    expect(out.status).toBe(409)
    expect(t.typed).toEqual([])
  })

  it('the session answer carries the open request, so the app opens the sheet', async () => {
    const { d } = deps()
    await handleBrowser({ url: '/api/browser/session', method: 'POST' }, d)
    askForInput('tg-900000001', {
      id: 'q0',
      kind: 'code',
      why: 'the SMS code',
      host: 'bank.example',
      label: 'Code',
    })
    const out = await handleBrowser(
      { url: '/api/browser/session', method: 'GET' },
      d
    )
    expect(
      (out.body as { inputRequest?: { why: string; kind: string } })
        .inputRequest
    ).toMatchObject({
      kind: 'code',
      why: 'the SMS code',
    })
  })

  it('answers the agent that asked for it (browser_ask_input), with the length only', async () => {
    const t = typing()
    const { d } = deps({ typeIo: t.io })
    await open(d)
    askForInput('tg-900000001', {
      id: 'q1',
      kind: 'password',
      why: 'sign in',
      host: 'accounts.example.com',
      label: '',
    })
    await post(d, { text: SECRET, enter: true })
    expect(pendingInput('tg-900000001')).toBeNull()
    const got = await waitForTyped('tg-900000001', 'q1', 0)
    expect(got).toMatchObject({
      chars: SECRET.length,
      field: 'password',
      enter: true,
    })
    expect(JSON.stringify(got)).not.toContain(SECRET)
  })

  it('typing takes the wheel: the agent stands still while the person signs in', async () => {
    const t = typing()
    const { d, pool } = deps({ typeIo: t.io })
    await open(d)
    const said: string[] = []
    const query = pool.query.bind(pool)
    pool.query = (async (sql: string, params?: unknown[]) => {
      said.push(sql)
      return query(sql, params as never)
    }) as typeof pool.query
    await post(d, { text: 'x' })
    expect(said.some(q => /person_wheel_until = now\(\)/.test(q))).toBe(true)
  })
})

describe('the agent starts the browser itself (A2A test, 2026-09-22)', () => {
  it('opens through the same door as the button, as the agent, and the person is told', async () => {
    const { configureAgentStart, startBrowserAsAgent } = await import(
      './src/browser/routes'
    )
    const { d, sent, driver } = deps({ actor: () => 'person' })
    configureAgentStart(() => d)
    expect(await startBrowserAsAgent('tg-900000001')).toBe(true)
    expect(driver.started).toHaveLength(1)
    /* Announced as the AGENT's doing, whatever door the deps normally see. */
    expect(sent).toHaveLength(1)
    expect(sent[0].to).toBe('tg-900000001')
  })

  it('without the broker wired, it says no instead of pretending', async () => {
    const { configureAgentStart, startBrowserAsAgent } = await import(
      './src/browser/routes'
    )
    configureAgentStart(() => ({ ...deps().d, driver: null }))
    expect(await startBrowserAsAgent('tg-900000001')).toBe(false)
  })
})

describe("the tab strip is the person's door (/api/browser/strip)", () => {
  /* A pod with three real pages and the browser's own machinery beside them. */
  const pod = (targets?: CdpTarget[], agents?: StripIo['agents']) => {
    const calls: string[] = []
    let visibleAsked = 0
    let list: CdpTarget[] = targets ?? [
      {
        id: 'A',
        type: 'page',
        title: 'Inbox',
        url: 'https://mail.example.com/u/0?token=secret#inbox',
      },
      {
        id: 'B',
        type: 'page',
        title: 'Docs',
        url: 'https://docs.example.org/d/1',
      },
      {
        id: 'X',
        type: 'page',
        title: 'Vault',
        url: 'chrome-extension://abc/popup.html',
      },
      { id: 'S', type: 'page', title: 'Settings', url: 'chrome://settings/' },
      {
        id: 'D',
        type: 'page',
        title: 'DevTools',
        url: 'devtools://devtools/inspector.html',
      },
      {
        id: 'W',
        type: 'service_worker',
        title: 'sw',
        url: 'https://mail.example.com/sw.js',
      },
    ]
    const io: StripIo = {
      list: async () => list,
      visible: async () => {
        visibleAsked += 1
        return new Set(['B'])
      },
      agents,
      activate: async (_, id) => {
        calls.push(`activate:${id}`)
      },
      open: async (_, url) => {
        calls.push(`open:${url}`)
        const made = { id: 'N', type: 'page', title: '', url }
        list = [...list, made]
        return made
      },
      close: async (_, id) => {
        calls.push(`close:${id}`)
        list = list.filter(t => t.id !== id)
      },
    }
    return { io, calls, visibleAsked: () => visibleAsked }
  }
  const live = async (d: BrowserDeps) => {
    const pool = (await d.getPool()) as unknown as ReturnType<typeof fakePool>
    pool.rows.set('tg-900000001', {
      telegram_id: 'tg-900000001',
      session_id: 'tok-live',
      pod_id: 'pod-live',
      endpoint: '127.0.0.1:32768',
      cdp_endpoint: '127.0.0.1:9222',
      state: 'live',
      view_token: 'v',
      admin_token: 'a',
      last_seen_at: Date.now(),
    } as never)
    return pool
  }
  const get = (d: BrowserDeps) =>
    handleBrowser({ url: '/api/browser/strip', method: 'GET' }, d)
  const post = (d: BrowserDeps, body: unknown) =>
    handleBrowser(
      { url: '/api/browser/strip', method: 'POST' },
      { ...d, readBody: async () => JSON.stringify(body) }
    )
  type Tabs = {
    tabs: Array<{
      id: string
      title: string
      host: string
      active: boolean
      agent: 'desk' | 'chat' | null
    }>
  }

  beforeEach(() => resetStripMemory())

  it("lists the person's real pages: title and host, never a path or query", async () => {
    const { io } = pod()
    const { d } = deps({ stripIo: io })
    await live(d)
    const out = await get(d)
    expect(out.status).toBe(200)
    const { tabs } = out.body as unknown as Tabs
    /* chrome://, devtools://, chrome-extension:// and a worker are not tabs. */
    expect(tabs.map(t => t.id)).toEqual(['A', 'B'])
    expect(tabs[0]).toEqual({
      id: 'A',
      title: 'Inbox',
      host: 'mail.example.com',
      active: false,
      agent: null,
    })
    /* The visible document is the one in front. */
    expect(tabs[1].active).toBe(true)
    const said = JSON.stringify(out.body)
    expect(said).not.toContain('token=secret')
    expect(said).not.toContain('/u/0')
    expect(said).not.toContain('127.0.0.1')
  })

  it('REFUSES an agent key on reading and on acting, and does nothing', async () => {
    const { io, calls } = pod()
    const { d } = deps({ stripIo: io, actor: () => 'agent' })
    await live(d)
    expect((await get(d)).status).toBe(403)
    expect((await post(d, { action: 'close', id: 'A' })).status).toBe(403)
    expect((await post(d, { action: 'new' })).status).toBe(403)
    expect(calls).toEqual([])
  })

  it("switches, and renews the person's wheel instead of refusing", async () => {
    const { io, calls } = pod()
    const { d, pool } = deps({ stripIo: io })
    await live(d)
    pool.statements.length = 0
    const out = await post(d, { action: 'activate', id: 'A' })
    expect(out.status).toBe(200)
    expect(calls).toEqual(['activate:A'])
    expect(
      pool.statements.some(s => s.includes('PERSON_WHEEL_UNTIL = NOW()'))
    ).toBe(true)
    /* The person's choice is in front while the pages cannot say otherwise. */
    const after = (out.body as unknown as Tabs).tabs
    expect(after.find(t => t.active)?.id).toBe('B')
  })

  it('opens a new tab on a real page, and renews the wheel', async () => {
    const { io, calls } = pod()
    const { d, pool } = deps({ stripIo: io })
    await live(d)
    pool.statements.length = 0
    const out = await post(d, { action: 'new' })
    expect(out.status).toBe(200)
    expect(calls[0]).toMatch(/^open:https:\/\//)
    expect(calls).toContain('activate:N')
    expect(
      pool.statements.some(s => s.includes('PERSON_WHEEL_UNTIL = NOW()'))
    ).toBe(true)
  })

  it('closes a tab, but NEVER the last page', async () => {
    const { io, calls } = pod()
    const { d } = deps({ stripIo: io })
    await live(d)
    expect((await post(d, { action: 'close', id: 'A' })).status).toBe(200)
    expect(calls).toEqual(['close:A'])
    /* B is the last real page now: the browser's own pages do not count. */
    const last = await post(d, { action: 'close', id: 'B' })
    expect(last.status).toBe(409)
    expect(calls).toEqual(['close:A'])
  })

  it("refuses a new tab at the pod's cap", async () => {
    const many = Array.from({ length: 12 }, (_, i) => ({
      id: `P${i}`,
      type: 'page',
      title: `p${i}`,
      url: `https://site${i}.example.com/`,
    }))
    const { io, calls } = pod(many)
    const { d } = deps({ stripIo: io })
    await live(d)
    expect((await post(d, { action: 'new' })).status).toBe(409)
    expect(calls).toEqual([])
  })

  it("will not act on the browser's own pages or on a tab it does not list", async () => {
    const { io, calls } = pod()
    const { d } = deps({ stripIo: io })
    await live(d)
    expect((await post(d, { action: 'activate', id: 'X' })).status).toBe(404)
    expect((await post(d, { action: 'close', id: 'S' })).status).toBe(404)
    expect((await post(d, { action: 'activate', id: 'nope' })).status).toBe(404)
    expect((await post(d, { action: 'reload', id: 'A' })).status).toBe(400)
    expect(calls).toEqual([])
  })

  it('says to open the browser first when there is none', async () => {
    const { io } = pod()
    const { d } = deps({ stripIo: io })
    expect((await get(d)).status).toBe(409)
  })

  it("never reaches somebody else's browser: the pod is the caller's own", async () => {
    const { io, calls } = pod()
    const owner = deps({ stripIo: io })
    const pool = await live(owner.d)
    /* Person B, signed in, on the same render, while A's pod is live. */
    const other = deps({
      pool,
      stripIo: io,
      identity: () => 'tg-900000002',
    }).d
    expect((await get(other)).status).toBe(409)
    expect((await post(other, { action: 'close', id: 'A' })).status).toBe(409)
    expect((await post(other, { action: 'activate', id: 'B' })).status).toBe(
      409
    )
    expect(calls).toEqual([])
  })

  it('a read is not use: the poll writes nothing, not even last_seen_at', async () => {
    const { io } = pod()
    const { d, pool } = deps({ stripIo: io })
    await live(d)
    pool.statements.length = 0
    expect((await get(d)).status).toBe(200)
    expect(
      pool.statements.filter(s => /^\s*(update|insert|delete)/i.test(s))
    ).toEqual([])
  })

  it('marks the tab an agent works in with one word: desk or chat', async () => {
    const { io } = pod(undefined, () => ({
      desk: new Set(['A']),
      chat: new Set(['B']),
    }))
    const { d } = deps({ stripIo: io })
    await live(d)
    const { tabs } = (await get(d)).body as unknown as Tabs
    expect(tabs.map(t => [t.id, t.agent])).toEqual([
      ['A', 'desk'],
      ['B', 'chat'],
    ])
  })

  it("will not close an agent's tab without the person's confirm (409 agent-working)", async () => {
    const { io, calls } = pod(undefined, () => ({
      desk: new Set(['A']),
      chat: new Set(),
    }))
    const { d } = deps({ stripIo: io })
    await live(d)
    const refused = await post(d, { action: 'close', id: 'A' })
    expect(refused.status).toBe(409)
    expect(refused.body).toMatchObject({
      ok: false,
      error: 'agent-working',
      reason: 'agent-working',
      agent: 'desk',
    })
    /* A string or a number is not a yes. */
    expect(
      (await post(d, { action: 'close', id: 'A', confirm: 'true' })).status
    ).toBe(409)
    expect(calls).toEqual([])
    const done = await post(d, { action: 'close', id: 'A', confirm: true })
    expect(done.status).toBe(200)
    expect(calls).toEqual(['close:A'])
  })

  it('a tab nobody works in closes without a confirm', async () => {
    const { io, calls } = pod(undefined, () => ({
      desk: new Set(),
      chat: new Set(['B']),
    }))
    const { d } = deps({ stripIo: io })
    await live(d)
    expect((await post(d, { action: 'close', id: 'A' })).status).toBe(200)
    expect(calls).toEqual(['close:A'])
  })

  it('two reads inside the cache ask the pod which tab is in front once', async () => {
    const { io, visibleAsked } = pod()
    const { d } = deps({ stripIo: io })
    await live(d)
    expect((await get(d)).status).toBe(200)
    expect((await get(d)).status).toBe(200)
    expect(visibleAsked()).toBe(1)
    /* An action makes the old answer stale: the next read asks again. */
    await post(d, { action: 'activate', id: 'A' })
    expect(visibleAsked()).toBe(2)
    await get(d)
    expect(visibleAsked()).toBe(2)
  })
})
