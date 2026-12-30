/**
 * THE BROKER: WHO ASKED, DO THEY ALREADY HAVE A BROWSER, START ONE IF NOT.
 *
 * This is the only door to a per-client browser. Everything it protects was
 * measured rather than assumed (docs/architecture/remote-browser-f0-
 * measurements.md), and three decisions here carry the weight:
 *
 * 1. NO IDENTITY, NO BROWSER. There is no anonymous mode and no default
 *    answer. A browser is somebody's logged-in accounts; a wrong guess about
 *    whose it is hands one person another person's mail.
 *
 * 2. THE POD ADDRESS NEVER TRAVELS. The client receives a path through us and
 *    a token, never `host:port` of the pod. A pod address in a client is an
 *    address anybody can try, and behind it sits a browser already signed in
 *    as that person.
 *
 * 3. A LIVE POD IS REUSED, NOT REPLACED. Pressing the button twice must not
 *    strand the first pod: an orphan pod is a browser nobody is watching that
 *    still holds live sessions, and it costs ~743 MiB for as long as it is
 *    forgotten.
 *
 * WHAT THIS DOES NOT DO YET, said plainly so nobody assumes otherwise:
 *
 * - `/live/:sessionId` DOES NOT EXIST. `viewUrl` names where the viewer will
 *   be proxied; until that proxy is written the path 404s, and a pod started
 *   here can only be reached from inside our network. That is the next step,
 *   and the order is deliberate: the address of a signed-in browser should
 *   not become reachable before the thing guarding it is written.
 * - Idle pods are not stopped. A pod lives until it is stopped here.
 * - The agent's side (the MCP facade over CDP) is not exposed at all.
 *
 * THE PROFILE IS PERSISTED, and this file used to say the opposite. It is on a
 * volume mounted at the pod's profile path (pod-driver.ts PROFILE_PATH), so
 * stopping, starting and restarting all keep the person's logins; only DELETE
 * /api/browser/profile wipes them. The stale line mattered: it made a restart
 * look like something that costs the person their accounts, which is the
 * opposite of true and is why the one cure for a broken pod was avoided.
 */

import {
  importCookies,
  MAX_IMPORT_BYTES,
  parseCookieExport,
  sitesOf,
  type CookieParam,
} from './cookie-import'
import { readLogins, loginsOfPerson, type NetworkLogin } from './logins'
import {
  ensureBrowserSessions,
  readSession,
  writeSession,
  dropSession,
  touchSession,
  type BrowserSession,
  type Queryable,
  setWheel,
  personHasTheWheel,
  markAllowed,
} from './sessions'
import {
  ensureBrowserProfiles,
  profileIdFor,
  readProfileId,
  forgetProfile,
} from './profiles'
import { fitDesktop, isVisibleBox, wantedScreen } from './screen'
import { handMouseToPerson } from './mouse'
import { lastAnnouncedDeskStart, readJournal, recordStep } from './journal'
import type { PodDriver } from './pod-driver'
import {
  announceBrowserStarted,
  deskStartMayAnnounce,
  type Actor,
  type Announcer,
} from './announce'
import {
  cdpTypeIo,
  canTypeInto,
  parseTypeBody,
  MAX_TYPE_BODY_BYTES,
  type Focus,
  type TypeIo,
} from './person-type'
import {
  markTyped,
  markChosen,
  pendingInput,
  inputRequestView,
} from './input-request'
import {
  ensureApprovals,
  pendingApprovalFor,
  decideAsPerson,
  allowedActHost,
} from './approvals'
import { handleStrip, type StripIo } from './tab-strip'

export const BROWSER_PATHS = [
  '/api/browser/session',
  '/api/browser/profile',
  '/api/browser/screen',
  '/api/browser/cookies',
  '/api/browser/journal',
  '/api/browser/wheel',
  '/api/browser/type',
  '/api/browser/decide',
  '/api/browser/choose',
  '/api/browser/round',
  '/api/browser/learned',
  '/api/browser/strategy',
  '/api/browser/desks',
  '/api/browser/scenarios',
  '/api/browser/reach',
  '/api/browser/tabs',
  '/api/browser/strip',
  '/api/browser/watch',
  '/api/browser/heal',
  '/api/browser/logins',
  '/api/browser/sites',
  '/api/browser/watch-links',
] as const

export function isBrowserPath(path: string): boolean {
  return (BROWSER_PATHS as readonly string[]).includes(path)
}

export type BrowserIdentity = string | { reason: string } | null

export interface BrowserDeps {
  getPool: () => Promise<Queryable>
  identity: (req: { url?: string; method?: string }) => BrowserIdentity
  /**
   * Null where this deployment cannot run pods -- Railway, for one. A missing
   * driver is answered as "not configured" rather than left to fail deeper
   * and look to the person like a browser that is broken.
   */
  driver: PodDriver | null
  /** Random, unguessable, long. Injected so tests are deterministic. */
  newToken: () => string
  /**
   * Which door the caller came through. Only an agent-started browser is
   * announced; telling somebody their browser started a second after they
   * pressed the button is the noise that gets a channel muted.
   */
  actor: (req: { url?: string; method?: string }) => Actor
  /** Optional: without it nothing is announced and nothing breaks. */
  announcer?: Announcer
  /** Injected for tests; defaults to process.env. */
  env?: Record<string, string | undefined>
  /**
   * The request body, for the one route that has one (the logins import).
   * Capped by the caller; absent, that route answers that it is not wired.
   */
  readBody?: (
    req: { url?: string; method?: string },
    maxBytes: number
  ) => Promise<string>
  /** Injected for tests; defaults to writing into the pod over CDP. */
  importCookies?: (cdpEndpoint: string, cookies: CookieParam[]) => Promise<void>
  /**
   * Injected for tests; defaults to reading the pod's cookies over CDP
   * (logins.ts). Used to answer "which networks are now signed in" right
   * after an import, so the person sees proof of the work, not just of the
   * import having run.
   */
  readLogins?: (cdpEndpoint: string) => Promise<NetworkLogin[]>
  /**
   * Injected for tests; defaults to logins.ts. Answers the read-only
   * GET /api/browser/logins -- which networks the clone is signed into RIGHT
   * NOW, without importing anything. Returns null when no browser is running,
   * and null is a THIRD outcome: "nobody to ask", never "signed out of all".
   */
  personLogins?: (
    q: Queryable,
    telegramId: string
  ) => Promise<NetworkLogin[] | null>
  /** Injected for tests; defaults to the pod over CDP (person-type.ts). */
  typeIo?: TypeIo
  /** Injected for tests; defaults to the pod over CDP (tab-strip.ts). */
  stripIo?: StripIo
  /**
   * Is the browser still a browser (health.ts). Injected so the one route that
   * asks before restarting anything can be tested without a pod, and so "it
   * answers" is a decision made from a probe rather than from a stored row.
   */
  probeBrowser?: (cdpEndpoint: string) => Promise<boolean>
}

/**
 * Who the single shared pod belongs to.
 *
 * BROWSER_POD_OWNER names them; unset, it is the platform owner. There is no
 * way to name two, on purpose -- see the gate in handleBrowser.
 */
export function isThePodsOwner(
  who: string,
  env: Record<string, string | undefined> = process.env
): boolean {
  const owner = (
    env.BROWSER_POD_OWNER ||
    env.OWNER_TELEGRAM_ID ||
    '144022504'
  ).trim()
  return Boolean(who) && who === owner
}

export interface RouteResult {
  status: number
  body: Record<string, unknown>
}

/**
 * What a client is allowed to know about its own session.
 *
 * Deliberately not included: `podId`, the pod endpoint and `adminToken`. The
 * first two are addresses of a running browser, the third is the key to the
 * room's settings. None of them make the mini app work, so none of them go.
 */
function publicView(s: BrowserSession): Record<string, unknown> {
  return {
    ok: true,
    state: s.state,
    sessionId: s.sessionId,
    viewUrl: `/live/${s.sessionId}?t=${encodeURIComponent(s.viewToken)}`,
    /*
     * Who is driving, so a page opened later -- the board, a second device,
     * the app after a reload -- shows the truth instead of assuming the agent
     * (sessions.ts personHasTheWheel). An agent reads it too: "the person is
     * driving" is worth knowing before it tries to click.
     */
    wheel: personHasTheWheel(s, Date.now()) ? 'person' : 'agent',
    /* The agent is waiting for the person to type something (input-request.ts). */
    inputRequest: inputRequestView(pendingInput(s.telegramId)),
  }
}

export async function handleBrowser(
  req: { url?: string; method?: string },
  deps: BrowserDeps
): Promise<RouteResult> {
  const path = (req.url || '').split('?')[0]
  if (!isBrowserPath(path)) return { status: 404, body: { ok: false } }

  const identityResult = deps.identity(req)
  if (
    identityResult &&
    typeof identityResult === 'object' &&
    'reason' in identityResult
  ) {
    return {
      status: 401,
      body: {
        ok: false,
        reason: identityResult.reason,
        error: 'нужна подпись, сессия приложения или ключ агента', // cyrillic-ok: user-facing error
      },
    }
  }
  if (!identityResult) {
    return {
      status: 401,
      body: {
        ok: false,
        error: 'нужна подпись, сессия приложения или ключ агента',
      }, // cyrillic-ok
    }
  }
  const who = identityResult

  const driver = deps.driver
  if (!driver) {
    return {
      status: 503,
      body: {
        ok: false,
        state: 'unavailable',
        error: 'удалённый браузер на этой площадке не настроен', // cyrillic-ok: user-facing error
      },
    }
  }

  /*
   * A SHARED POD BELONGS TO EXACTLY ONE PERSON.
   *
   * `fixed` is one provisioned browser: one Chromium, one profile, one set
   * of cookies. Handed to everybody who opens the tab, the first person to
   * sign into their mail would open it to all the rest -- the opposite of
   * the rule this whole design rests on. So it is handed to ONE telegram id
   * and to nobody else, and everybody else gets the same honest answer they
   * got before any pod existed.
   *
   * One id, not the keepers list: two trusted people sharing one browser
   * still share each other's logins. A list would be a second place for
   * "who may see whose accounts" to be decided, and the wrong place.
   */
  if (driver.name === 'fixed' && !isThePodsOwner(who, deps.env)) {
    return {
      status: 503,
      body: {
        ok: false,
        state: 'unavailable',
        error: 'удалённый браузер на этой площадке не настроен', // cyrillic-ok: user-facing error
      },
    }
  }

  const pool = await deps.getPool()
  await ensureBrowserSessions(pool)
  await ensureBrowserProfiles(pool)
  const method = (req.method || 'GET').toUpperCase()

  /*
   * TWO DIFFERENT DOORS, AND THE DIFFERENCE IS THE WHOLE POINT.
   *
   *   DELETE /api/browser/session  -- close the browser, KEEP the logins.
   *                                   The ordinary thing, done all the time.
   *   DELETE /api/browser/profile  -- forget me: stop AND wipe the disk.
   *                                   Irreversible, and the person's right.
   *
   * Collapsing them would mean either logins lost on every close, or a red
   * button that quietly leaves the cookies behind.
   */
  /*
   * WHAT THE AGENT DID IN THIS BROWSER (journal.ts): the person's own steps,
   * newest first. Read-only; the agent's key may read it too -- it is the
   * agent's own record of its own work.
   */
  /*
   * WHO HOLDS THE WHEEL (sessions.ts setWheel). The person's door only: the
   * person takes it by touching the picture and hands it back by a press;
   * an agent key may not take it from them, or give itself the wheel back.
   *
   * LETTING GO IS NOT TAKING. That rule was written about an agent GAINING
   * control and refused both directions, so an agent that opened the browser
   * itself (POST /api/browser/session starts with the agent holding the wheel)
   * could never put it down -- measured 2026-09-27, a probe left the wheel in
   * the agent's hands with nobody driving. Handing the wheel to the PERSON only
   * ever reduces what the agent may do, so it is allowed from either door; the
   * agent still cannot give itself the wheel.
   */
  if (path === '/api/browser/wheel') {
    if (method !== 'POST') {
      return { status: 405, body: { ok: false, error: 'POST only' } }
    }
    const holder = new URLSearchParams((req.url || '').split('?')[1] || '').get(
      'holder'
    )
    if (holder !== 'person' && holder !== 'agent') {
      return { status: 400, body: { ok: false, error: 'holder=person|agent' } }
    }
    if (deps.actor(req) !== 'person' && holder !== 'person') {
      return {
        status: 403,
        body: {
          ok: false,
          error: "the wheel is the person's to take; an agent may only give it",
        },
      }
    }
    await setWheel(pool, who, holder)
    /*
     * Taking the wheel is a touch: the pod's mouse follows it (mouse.ts).
     * Not awaited -- the touch must not wait on the pod -- and a pod that
     * refuses leaves the wheel taken all the same.
     */
    if (holder === 'person') {
      const s = await readSession(pool, who)
      if (s?.state === 'live' && s.endpoint)
        void handMouseToPerson({
          endpoint: s.endpoint,
          adminToken: s.adminToken,
        })
          .then(r => console.log('[browser:mouse]', who, JSON.stringify(r)))
          .catch(e =>
            console.warn('[browser:mouse] failed', who, String(e).slice(0, 200))
          )
    }
    return { status: 200, body: { ok: true, holder } }
  }

  /*
   * THE ROUND, ON DEMAND (agent/rounds.ts). The cron walks the person's
   * connected accounts every few hours; this is the same walk started by
   * the person, because "it runs every three hours" is not something anybody
   * can watch. Their door only: it opens pages in their browser.
   */
  if (path === '/api/browser/round') {
    if (method !== 'POST') {
      return { status: 405, body: { ok: false, error: 'POST only' } }
    }
    if (deps.actor(req) !== 'person') {
      return {
        status: 403,
        body: { ok: false, error: "a round is the person's to start" },
      }
    }
    const { runRoundNow, runEveryDeskNow } = await import(
      '../agent/rounds-wiring'
    )
    const profile = new URLSearchParams(
      (req.url || '').split('?')[1] || ''
    ).get('profile')
    /*
     * No desk named means every desk, each in its own window, side by side
     * (browser/windows.ts): that is what makes the agents parallel rather
     * than a queue with one tab.
     */
    const said = profile
      ? await runRoundNow(pool, who, profile)
      : await runEveryDeskNow(pool, who)
    console.log('[rounds] asked by the person:', said.slice(0, 300))
    return { status: 200, body: { ok: true, round: said } }
  }

  /*
   * WHAT THE AGENT LEARNED HERE (browser/recipes.ts): the labels its own
   * presses found, newest first. Readable by the person and by their agent
   * -- it is a list of words on buttons, nothing private.
   */
  /*
   * HOW MANY TABS ARE OPEN, AND HOW CLOSE THAT IS TO THE CEILING.
   *
   * The 27-tab wedge was invisible from outside: the pod answered HTTP 200
   * with a browser that could no longer fork. Read-only -- it lists targets
   * and prints the plan the sweep WOULD run, closing nothing. Addresses and
   * page titles are not returned, only counts and the doomed tabs' own urls,
   * which the sweep already writes into the log.
   */
  if (path === '/api/browser/tabs') {
    if (method !== 'GET') {
      return { status: 405, body: { ok: false, error: 'GET only' } }
    }
    const { listTargets, evaluateOn } = await import('./cdp')
    const { viewEveryPodTabs, TAB_CAP } = await import('./tab-sweep')
    /*
     * The probe is the whole point of this route now. Asking only `/json/list`
     * told us the pod was fine on 2026-09-27 while nothing on it could act, so
     * one real page is asked to add one and one.
     */
    const pods = await viewEveryPodTabs(
      pool,
      listTargets,
      process.env.BROWSER_POD_CDP,
      TAB_CAP,
      (cdp, id) => evaluateOn(cdp, id, '1 + 1')
    )
    return { status: 200, body: { ok: true, pods } }
  }

  if (path === '/api/browser/learned') {
    if (method !== 'GET') {
      return { status: 405, body: { ok: false, error: 'GET only' } }
    }
    const { learnedHere } = await import('./recipes')
    return { status: 200, body: { ok: true, learned: await learnedHere(pool) } }
  }

  /*
   * THE STRATEGY, READ AND WRITTEN WITHOUT A DEPLOY (agent/strategies.ts).
   * Reading is open to the person and their agent; writing is the person's
   * door only -- it is their agent's instructions, and an agent that could
   * widen its own rounds would be writing its own orders.
   */
  if (path === '/api/browser/strategy') {
    const { readStrategy, writeStrategy, roundStrategyOf } = await import(
      '../agent/strategies'
    )
    const { ROUND_SITES, SETTLE_MS } = await import('../agent/rounds')
    const fallback = {
      sites: ROUND_SITES,
      everyMin: Number(process.env.ROUNDS_EVERY_MIN) || 180,
      settleMs: SETTLE_MS,
    }
    if (method === 'GET') {
      const saved = await readStrategy(pool, 'rounds')
      return {
        status: 200,
        body: {
          ok: true,
          saved,
          inUse: roundStrategyOf(saved, fallback),
        },
      }
    }
    if (method !== 'POST') {
      return { status: 405, body: { ok: false, error: 'GET or POST' } }
    }
    if (deps.actor(req) !== 'person') {
      return {
        status: 403,
        body: {
          ok: false,
          error: "a strategy is the person's to write",
        },
      }
    }
    if (!deps.readBody) {
      return { status: 500, body: { ok: false, error: 'no body reader' } }
    }
    let wanted: unknown
    try {
      wanted = JSON.parse((await deps.readBody(req, 8192)) || '{}')
    } catch {
      return { status: 400, body: { ok: false, error: 'body is not JSON' } }
    }
    await writeStrategy(pool, 'rounds', wanted)
    return {
      status: 200,
      body: { ok: true, inUse: roundStrategyOf(wanted, fallback) },
    }
  }

  /*
   * THE DESKS (agent/profiles.ts): every line of work the agent keeps for
   * this person, with the accounts that belong to it and the settings in
   * use. Read-only; the app draws a cabinet per desk from this.
   */
  if (path === '/api/browser/desks') {
    if (method !== 'GET') {
      return { status: 405, body: { ok: false, error: 'GET only' } }
    }
    const { PROFILES, strategyKeyOf } = await import('../agent/profiles')
    const { readStrategy, roundStrategyOf } = await import(
      '../agent/strategies'
    )
    const { SETTLE_MS } = await import('../agent/rounds')
    const desks = []
    for (const p of PROFILES) {
      const saved = await readStrategy(pool, strategyKeyOf(p.id))
      desks.push({
        id: p.id,
        name: p.name,
        about: p.about,
        inUse: roundStrategyOf(saved, {
          sites: p.sites,
          everyMin: Number(process.env.ROUNDS_EVERY_MIN) || 180,
          settleMs: SETTLE_MS,
        }),
      })
    }
    return { status: 200, body: { ok: true, desks } }
  }

  /*
   * THE SCENARIOS (agent/scenarios.ts): the runs the agent can repeat, and
   * the door that starts one. Reading is open to the person and their agent;
   * starting is the person's door only -- a scenario acts in their browser.
   */
  if (path === '/api/browser/scenarios') {
    const { SCENARIOS, scenarioOf, stepInWords } = await import(
      '../agent/scenarios'
    )
    const q = new URLSearchParams((req.url || '').split('?')[1] || '')
    if (method === 'GET') {
      return {
        status: 200,
        body: {
          ok: true,
          scenarios: SCENARIOS.map(s => ({
            id: s.id,
            name: s.name,
            steps: s.steps.map(stepInWords),
          })),
        },
      }
    }
    if (method !== 'POST') {
      return { status: 405, body: { ok: false, error: 'GET or POST' } }
    }
    if (deps.actor(req) !== 'person') {
      return {
        status: 403,
        body: { ok: false, error: "a scenario is the person's to start" },
      }
    }
    const wanted = SCENARIOS.find(s => s.id === q.get('id'))
    if (!wanted) {
      return { status: 404, body: { ok: false, error: 'no such scenario' } }
    }
    /* Read back through the same gate a saved row would pass, so the
       shipped defaults cannot be looser than what a person may save. */
    const safe = scenarioOf(wanted)
    if (!safe) {
      return { status: 400, body: { ok: false, error: 'not a scenario' } }
    }
    const { runScenarioNow } = await import('../agent/scenarios-wiring')
    const out = await runScenarioNow(pool, who, safe)
    console.log('[scenario]', safe.id, JSON.stringify(out).slice(0, 300))
    return { status: 200, body: { ok: out.ok, ran: out } }
  }

  /*
   * WHAT THE NUMBERS SAY about the link-in-the-reply hypothesis
   * (agent/reach-test.ts). Read-only, and it says plainly when there is not
   * enough to compare rather than inventing a verdict.
   */
  if (path === '/api/browser/reach') {
    if (method !== 'GET') {
      return { status: 405, body: { ok: false, error: 'GET only' } }
    }
    const { postsSoFar } = await import('../agent/reach-log')
    const { whatTheNumbersSay } = await import('../agent/reach-test')
    const posts = await postsSoFar(pool)
    return {
      status: 200,
      body: {
        ok: true,
        posts: posts.length,
        verdict: whatTheNumbersSay(posts),
      },
    }
  }

  if (path === '/api/browser/journal') {
    if (method !== 'GET') {
      return { status: 405, body: { ok: false, error: 'GET only' } }
    }
    const q = new URLSearchParams((req.url || '').split('?')[1] || '')
    const steps = await readJournal(
      pool,
      who,
      Number(q.get('limit')) || undefined,
      // Probes (tri journal --probes) stay out of the person's view unless asked for.
      { probes: q.get('probes') === '1' }
    )
    /*
     * errors=1 asks the focused question instead of the whole log: for each
     * failed step, what did the agent actually look at just before it (saw.ts).
     * A derived view over the same rows -- no second read, no second table.
     */
    if (q.get('errors') === '1') {
      const { sawAtErrors } = await import('./saw')
      return { status: 200, body: { ok: true, errors: sawAtErrors(steps) } }
    }
    return { status: 200, body: { ok: true, steps } }
  }

  /*
   * WHICH NETWORKS THE CLONE IS SIGNED INTO, READ-ONLY (logins.ts). The only
   * way to see this before was to IMPORT cookies (a write) and read the
   * `signedIn` it echoes back, or to call the browser_logins agent tool. This
   * asks the same question without touching anything: no page opens, no cookie
   * is written, so it runs even while the person drives.
   *
   * `running: false` is the third outcome, kept apart on purpose: no browser is
   * running, so nobody was asked -- NOT "signed out of everything", which is
   * what an empty list would have read as. Only when a pod answers do we report
   * per-network state, and even `signed_in` means the browser HOLDS a login,
   * not that the site still honours it (logins.ts). Never a cookie value.
   */
  if (path === '/api/browser/logins') {
    if (method !== 'GET') {
      return { status: 405, body: { ok: false, error: 'GET only' } }
    }
    const read = deps.personLogins ?? loginsOfPerson
    const networks = await read(pool, who)
    if (networks === null) {
      return { status: 200, body: { ok: true, running: false } }
    }
    return { status: 200, body: { ok: true, running: true, networks } }
  }

  /*
   * THE PERSON'S OWN SITE LIST (site-rules.ts). Anyone signed in as this
   * person reads it; the agent key may only tighten it (a new site, or ask
   * -> block); removing a rule or loosening block -> ask is the person's door.
   */
  if (path === '/api/browser/sites') {
    const { siteRulesOf, setSiteRule, removeSiteRule } = await import(
      './site-rules'
    )
    const by = deps.actor(req) === 'person' ? 'person' : 'agent'
    if (method === 'GET') {
      const sites = await siteRulesOf(pool, who)
      if (sites === null) {
        return {
          status: 503,
          body: { ok: false, error: 'the site list could not be read' },
        }
      }
      return { status: 200, body: { ok: true, sites } }
    }
    if (method === 'DELETE') {
      if (by !== 'person') {
        return {
          status: 403,
          body: { ok: false, error: "removing a site is the person's to do" },
        }
      }
      const site = new URLSearchParams((req.url || '').split('?')[1] || '').get(
        'site'
      )
      const removed = await removeSiteRule(pool, who, site)
      return { status: 200, body: { ok: true, removed } }
    }
    if (method !== 'POST') {
      return { status: 405, body: { ok: false, error: 'GET, POST or DELETE' } }
    }
    if (!deps.readBody) {
      return { status: 501, body: { ok: false, error: 'not wired' } }
    }
    let want: { site?: unknown; rule?: unknown }
    try {
      want = JSON.parse((await deps.readBody(req, 4096)) || '{}') ?? {}
    } catch {
      return { status: 400, body: { ok: false, error: 'the body is not JSON' } }
    }
    const r = await setSiteRule(pool, who, want.site, want.rule, by)
    if (!r.ok) return { status: r.status, body: { ok: false, error: r.error } }
    return { status: 200, body: r }
  }

  /*
   * LINKS TO WATCH THE BROWSER WITHOUT THE WHEEL (watch-link.ts). Every
   * method is the person's door: an agent that could mint a link could
   * publish its owner's screen, which is the invisible mode turned outward.
   * The token is in the answer to POST only, once; the list shows ids.
   */
  if (path === '/api/browser/watch-links') {
    if (deps.actor(req) !== 'person') {
      return {
        status: 403,
        body: { ok: false, error: "a watch link is the person's to make" },
      }
    }
    const wl = await import('./watch-link')
    if (method === 'GET') {
      return {
        status: 200,
        body: { ok: true, links: await wl.listWatchLinks(pool, who) },
      }
    }
    if (method === 'DELETE') {
      const id = new URLSearchParams((req.url || '').split('?')[1] || '').get(
        'id'
      )
      const revoked = await wl.revokeWatchLink(pool, who, id)
      return { status: revoked ? 200 : 404, body: { ok: revoked, revoked } }
    }
    if (method !== 'POST') {
      return { status: 405, body: { ok: false, error: 'GET, POST or DELETE' } }
    }
    if (!deps.readBody) {
      return { status: 501, body: { ok: false, error: 'not wired' } }
    }
    let want: { hours?: unknown; label?: unknown }
    try {
      want = JSON.parse((await deps.readBody(req, 2048)) || '{}') ?? {}
    } catch {
      return { status: 400, body: { ok: false, error: 'the body is not JSON' } }
    }
    const r = await wl.createWatchLink(pool, who, want)
    if (!r.ok) return { status: r.status, body: { ok: false, error: r.error } }
    return {
      status: 200,
      body: {
        ok: true,
        id: r.id,
        url: wl.watchUrl(r.token, deps.env ?? process.env),
        expiresAt: r.expiresAt,
      },
    }
  }

  /*
   * SINCE WHEN IS THE BROWSER NOT A BROWSER (watch.ts). Read-only, and it
   * probes nothing itself: the clock in render-server.ts writes the row, this
   * only reads it. The pod was unreadable for three days in September and the
   * one number nobody had was how long -- that number is here now.
   */
  if (path === '/api/browser/watch') {
    if (method !== 'GET') {
      return { status: 405, body: { ok: false, error: 'GET only' } }
    }
    const { readWatch, describeWatch } = await import('./watch')
    const state = await readWatch(pool)
    return {
      status: 200,
      body: { ok: true, watch: state, said: describeWatch(state, Date.now()) },
    }
  }

  /*
   * THE ONE REPAIR AN AGENT MAY MAKE ITSELF, AND ONLY ON A BROWSER THAT IS
   * DEMONSTRABLY BROKEN.
   *
   * Until now the watch recorded and nothing healed: `/api/browser/round`
   * refuses an agent key on purpose (a round opens pages in somebody's
   * browser), and the round is the only caller of `restartBrowserAsAgent`. So
   * the PID-ceiling wedge -- the one failure that a restart cures and only a
   * restart cures (health.ts) -- waited for a person to notice, which in
   * September meant three days.
   *
   * WHY IT IS SAFE TO LET AN AGENT DO THIS, AND WHERE THE LINE IS. A restart
   * that lands while the person is working in their own browser is worse than
   * a wedge they can see, so the gate is not "who asked" but "is it actually
   * broken": this probes the pod at the moment of the request and refuses
   * while it answers. The stored watch row is not consulted for the decision
   * -- it is up to five minutes old, and a stale row is exactly how a healthy
   * browser gets restarted.
   *
   * That is not hypothetical. On 2026-09-27 I read `running: false` from
   * `browser_status` (which was reading a deleted session row, not the
   * browser), concluded the pod was wedged, and restarted a browser that the
   * watch had as "answering for 16m" with eleven live pages on it. This route
   * is built so that mistake cannot be made through it: one probe, and a
   * refusal in plain words if the browser is well.
   */
  if (path === '/api/browser/heal') {
    if (method !== 'POST') {
      return { status: 405, body: { ok: false, error: 'POST only' } }
    }
    const session = await readSession(pool, who)
    const { unclaimedPodOf, ensurePodTenants } = await import('./pod-tenant')
    await ensurePodTenants(pool)
    const cdp =
      (session?.state === 'live' && session.cdpEndpoint) ||
      (await unclaimedPodOf(pool, who))
    if (!cdp) {
      return {
        status: 409,
        body: {
          ok: false,
          error:
            'no browser of this person is configured, so none can be healed',
        },
      }
    }
    const { browserBootId } = await import('./boot')
    const probe =
      deps.probeBrowser ??
      (async (endpoint: string) => {
        const { browserAnswers, cdpHealthIo } = await import('./health')
        return browserAnswers(endpoint, await cdpHealthIo())
      })
    const answers = await probe(cdp)
    if (answers) {
      return {
        status: 200,
        body: {
          ok: true,
          healed: false,
          /* Refusing is the useful answer here, so it is not an error. */
          why: 'the browser answers: a restart would take a working browser away from the person',
        },
      }
    }
    const bootBefore = await browserBootId(cdp)
    console.log('[browser:heal]', who, 'not answering, restarting')
    const back = await restartBrowserAsAgent(who, 'heal')
    const bootAfter = await browserBootId(cdp)
    return {
      status: 200,
      body: {
        ok: true,
        healed: back,
        /*
         * The boot identity is the only witness that the pod really went down
         * (boot.ts). Same identity and still silent means Chromium was never
         * restarted, and waiting longer will not help -- said plainly, because
         * the remedies differ.
         */
        rebooted: !!bootAfter && !!bootBefore && bootAfter !== bootBefore,
        why: back
          ? 'the browser was not answering and answers again'
          : 'restarted and it still does not answer: Chromium has to be restarted inside the pod',
      },
    }
  }

  if (path === '/api/browser/profile') {
    if (method !== 'DELETE') {
      return { status: 405, body: { ok: false, error: 'DELETE only' } }
    }
    return await wipe(pool, driver, who)
  }

  /*
   * THE DESKTOP IS RESHAPED TO THE DEVICE, and the size arrives in the query
   * rather than a body because this handler is given a url and a method and
   * nothing else. Two integers describing a rectangle are not worth growing
   * that seam for.
   */
  if (path === '/api/browser/screen') {
    if (method !== 'POST') {
      return { status: 405, body: { ok: false, error: 'POST only' } }
    }
    return await fit(pool, who, req.url || '')
  }

  /*
   * THE PERSON BRINGS THEIR LOGINS (cookie-import.ts). The person's door
   * only: an agent key is refused, because moving somebody's sessions is
   * theirs to do, not something done to them.
   */
  /*
   * THE PERSON TYPES FROM THEIR OWN KEYBOARD (person-type.ts). GET says
   * where it would land; POST types it. The person's door only.
   */
  if (path === '/api/browser/type') {
    if (deps.actor(req) !== 'person') {
      return {
        status: 403,
        body: {
          ok: false,
          error: 'вводить текст может только сам человек', // cyrillic-ok: user-facing error
        },
      }
    }
    if (method !== 'GET' && method !== 'POST') {
      return { status: 405, body: { ok: false, error: 'GET or POST' } }
    }
    return await personTypes(pool, deps, who, req, method === 'POST')
  }

  /*
   * THE TAB STRIP (tab-strip.ts, spec browser-tab-strip.t27). GET: every page
   * in the person's browser as id, clipped title, host and active. POST
   * {action, id?}: switch, open or close. The person's door only; the
   * diagnostic GET /api/browser/tabs above is a different door and stays.
   */
  if (path === '/api/browser/strip') {
    if (deps.actor(req) !== 'person') {
      return {
        status: 403,
        body: {
          ok: false,
          error: 'вкладками управляет только сам человек', // cyrillic-ok: user-facing error
        },
      }
    }
    if (method === 'GET')
      return await handleStrip(pool, who, null, deps.stripIo)
    if (method !== 'POST') {
      return { status: 405, body: { ok: false, error: 'GET or POST' } }
    }
    if (!deps.readBody) {
      return { status: 501, body: { ok: false, error: 'tabs are not wired' } }
    }
    let raw: string
    try {
      raw = await deps.readBody(req, 1024)
    } catch {
      return { status: 400, body: { ok: false, error: 'bad body' } }
    }
    return await handleStrip(pool, who, raw, deps.stripIo)
  }

  /*
   * THE PERSON ANSWERS THE AGENT'S QUESTION IN THE APP (approvals.ts
   * decideAsPerson). GET: their open question; POST {id, allow}: the answer.
   * The person's door only -- an agent answering its own question would be
   * no question at all.
   */
  if (path === '/api/browser/decide') {
    if (deps.actor(req) !== 'person') {
      return {
        status: 403,
        body: {
          ok: false,
          error: 'отвечать на вопрос агента может только сам человек', // cyrillic-ok: user-facing error
        },
      }
    }
    await ensureApprovals(pool)
    if (method === 'GET') {
      return {
        status: 200,
        body: { ok: true, approval: await pendingApprovalFor(pool, who) },
      }
    }
    if (method !== 'POST') {
      return { status: 405, body: { ok: false, error: 'GET or POST' } }
    }
    if (!deps.readBody) {
      return { status: 501, body: { ok: false, error: 'not wired' } }
    }
    let answer: { id?: unknown; allow?: unknown }
    try {
      answer = JSON.parse(await deps.readBody(req, 4096)) ?? {}
    } catch {
      return { status: 400, body: { ok: false, error: 'the body is not JSON' } }
    }
    if (typeof answer.id !== 'string' || typeof answer.allow !== 'boolean') {
      return {
        status: 400,
        body: { ok: false, error: 'id and allow are required' },
      }
    }
    const state = await decideAsPerson(pool, who, answer.id, answer.allow)
    if (!state) {
      return {
        status: 409,
        body: {
          ok: false,
          error: 'на этот вопрос уже ответили или он устарел',
        }, // cyrillic-ok: user-facing error
      }
    }
    /* A yes opens the guarded door for a few minutes (guard.ts), and hands
       the agent the wheel it needs to act on it. Only a question about
       acting on a page opens it, and only for that page's host. */
    if (state === 'allowed') {
      await markAllowed(pool, who, await allowedActHost(pool, answer.id, who))
      await setWheel(pool, who, 'agent').catch(() => {})
    }
    return { status: 200, body: { ok: true, state } }
  }

  /*
   * THE PERSON PRESSES ONE OF THE AGENT'S OPTIONS (input-request.ts
   * markChosen): a choice, or Done / Cannot for something only they can do.
   * The person's door only; only an option the agent offered; only once.
   */
  if (path === '/api/browser/choose') {
    if (deps.actor(req) !== 'person') {
      return {
        status: 403,
        body: { ok: false, error: 'выбирать может только сам человек' }, // cyrillic-ok: user-facing error
      }
    }
    if (method !== 'POST') {
      return { status: 405, body: { ok: false, error: 'POST only' } }
    }
    if (!deps.readBody) {
      return { status: 501, body: { ok: false, error: 'not wired' } }
    }
    let pick: { id?: unknown; option?: unknown }
    try {
      pick = JSON.parse(await deps.readBody(req, 4096)) ?? {}
    } catch {
      return { status: 400, body: { ok: false, error: 'the body is not JSON' } }
    }
    if (typeof pick.id !== 'string' || typeof pick.option !== 'string') {
      return {
        status: 400,
        body: { ok: false, error: 'id and option are required' },
      }
    }
    const asked = pendingInput(who)
    if (!markChosen(who, pick.id, pick.option)) {
      return {
        status: 409,
        body: {
          ok: false,
          error: 'на этот вопрос уже ответили или он устарел',
        }, // cyrillic-ok: user-facing error
      }
    }
    /*
     * PICKING AN OPTION IS CONSENT TO IT. The agent asked "Skip or Save?" on
     * a guarded page; the person pressed Save. Asking a second time for
     * permission to press Save is the double question that left the agent
     * standing on the Google page (owner, 2026-09-22). A choice opens the
     * guard's few minutes on the host it was asked on; Done / Cannot (an
     * action) opens nothing.
     */
    if (asked?.kind === 'choice') await markAllowed(pool, who, asked.host)
    /*
     * ANSWERING THE AGENT HANDS IT THE WHEEL. The person just told the agent
     * what to do; a touch near the card had taken the wheel, and the agent
     * stood still on the very step it had asked about (2026-09-22, X).
     */
    await setWheel(pool, who, 'agent').catch(() => {})
    return { status: 200, body: { ok: true } }
  }

  if (path === '/api/browser/cookies') {
    if (method !== 'POST') {
      return { status: 405, body: { ok: false, error: 'POST only' } }
    }
    if (deps.actor(req) !== 'person') {
      return {
        status: 403,
        body: {
          ok: false,
          error: 'переносить входы может только сам человек', // cyrillic-ok: user-facing error
        },
      }
    }
    return await bringLogins(pool, deps, who, req)
  }

  if (method === 'GET') return await describe(pool, deps, driver, who)
  if (method === 'POST')
    return await open(pool, deps, driver, who, deps.actor(req))
  if (method === 'DELETE') return await close(pool, driver, who)
  return { status: 405, body: { ok: false, error: 'GET, POST or DELETE' } }
}

async function describe(
  pool: Queryable,
  deps: BrowserDeps,
  driver: PodDriver,
  who: string
): Promise<RouteResult> {
  const existing = await readSession(pool, who)
  if (!existing) return { status: 200, body: { ok: true, state: 'none' } }

  /*
   * A row saying "live" is a claim, not a fact -- the pod can have died,
   * been reaped, or lost its host. Ask the driver before repeating it, or the
   * mini app shows a person a viewer for a browser that is not there.
   */
  if (existing.podId && !(await driver.alive(existing.podId))) {
    await dropSession(pool, who)
    return { status: 200, body: { ok: true, state: 'none' } }
  }
  /*
   * DELIBERATELY NOT TOUCHED HERE. The mini app polls this route every ten
   * seconds to notice an agent starting work; counting that as use would
   * keep a pod alive for as long as somebody has the app open, and the
   * idle reaper would never fire. Only real use counts -- see reaper.ts.
   */
  return { status: 200, body: publicView(existing) }
}

/*
 * THE AGENT STARTS THE BROWSER ITSELF (owner's A2A test, 2026-09-22: the
 * agent found the browser off and told the person to go and switch it on --
 * a trip to another tab for something the agent key is allowed to do).
 * Same door as the button, marked as the agent, so the person gets the
 * "the agent opened your browser" message with a way to watch.
 */
let agentStartDeps: (() => BrowserDeps) | null = null

export function configureAgentStart(deps: () => BrowserDeps): void {
  agentStartDeps = deps
}

/**
 * THE BROWSER IS RESTARTED WHEN IT IS NO LONGER A BROWSER.
 *
 * 2026-09-23: Chromium in the pod ran out of memory with a dozen tabs open.
 * It kept answering -- new tabs opened, and every one of them was blank --
 * so nothing looked broken from outside, and the round walked five accounts
 * seeing nothing. A pod in that state is cured by a restart and only by a
 * restart, and a restart keeps the person's logins: the profile is on a
 * volume, and only DELETE /api/browser/profile ever wipes it.
 *
 * WHY THIS IS NOT stop-then-start ANY MORE. On the `fixed` driver -- what
 * production runs -- `stop` is a documented no-op, so stopping and starting
 * dropped the row, wrote a new one, and handed back THE SAME broken Chromium
 * while this function returned true. Measured: the browser was unreadable from
 * 2026-09-24, every round "restarted" it, and the pod had not actually
 * restarted since 2026-09-23T11:21:26Z -- three days in which the person could
 * not sign in to anything and nothing said why. So the driver is asked for a
 * real restart, and the browser must ANSWER before this reports one
 * (health.ts): HTTP liveness is what lied.
 *
 * The person is told, because it is their browser and they may be watching
 * it at that moment.
 */
export async function restartBrowserAsAgent(
  who: string,
  by?: string
): Promise<boolean> {
  const deps = agentStartDeps?.()
  if (!deps?.driver) return false
  /*
   * A restart takes the person's browser away for a moment, so it is
   * journaled like a desk's start (#3450): the panel and `tri journal` say who
   * did it and whether it came back. Without `by` nothing is written -- same
   * rule as `startBrowserAsAgent`.
   */
  const t0 = Date.now()
  const { ok, why } = await restartInside(who, deps)
  if (by) {
    /* The journal never stands between the restart and its answer. */
    const pool = await deps.getPool().catch(() => null)
    if (pool)
      await recordStep(pool, who, {
        tool: 'browser_restart',
        ok,
        ms: Date.now() - t0,
        detail: ok ? { by } : { by, error: why },
      })
  }
  return ok
}

/*
 * Each way a restart can fail says which one it was, because the remedies
 * differ: a pod the driver cannot restart needs a person at Railway, one that
 * did not come back needs another start, and one that came back silent with
 * the same boot identity was never restarted at all (boot.ts).
 */
async function restartInside(
  who: string,
  deps: BrowserDeps
): Promise<{ ok: boolean; why: string }> {
  if (!deps.driver) return { ok: false, why: 'no driver' }
  const driver = deps.driver
  const pool = await deps.getPool()
  await ensureBrowserSessions(pool)
  await ensureBrowserProfiles(pool)

  /*
   * Read the boot identity FIRST, while the old browser is still up: it is the
   * only thing that can later say whether the pod really went down (boot.ts).
   * A pod that will not answer this simply leaves the verdict unknown.
   */
  const { browserBootId, bootVerdict } = await import('./boot')
  const before = await readSession(pool, who)
  const bootBefore = before?.cdpEndpoint
    ? await browserBootId(before.cdpEndpoint)
    : ''

  if (driver.restart) {
    const existing = await readSession(pool, who)
    const went = await driver
      .restart(existing?.podId ?? '')
      .catch((e: unknown) => {
        console.warn('[browser:restart]', who, String(e).slice(0, 200))
        return false
      })
    if (!went) {
      console.log(
        '[browser:restart]',
        who,
        'the driver cannot restart this pod'
      )
      return { ok: false, why: 'the driver cannot restart this pod' }
    }
    /* The pod it pointed at is going down: the row must not outlive it. */
    await dropSession(pool, who)
  } else {
    await close(pool, driver, who).catch(() => undefined)
  }

  const out = await open(pool, deps, driver, who, 'agent')
  if (out.status >= 300) {
    console.log('[browser:restart]', who, out.status, 'did not come back')
    return { ok: false, why: `did not come back (status ${out.status})` }
  }
  const back = await readSession(pool, who)
  if (!back?.cdpEndpoint) {
    /* No CDP means no agent can drive it; the person still has the wheel. */
    console.log('[browser:restart]', who, out.status, 'no cdp')
    return { ok: true, why: '' }
  }
  const { waitForBrowser, cdpHealthIo } = await import('./health')
  const answers = await waitForBrowser(back.cdpEndpoint, await cdpHealthIo())
  /*
   * Say which of the two things happened, because the remedies differ. A
   * browser that does not answer and kept its boot identity was never
   * restarted -- waiting longer will not help, Chromium has to be restarted
   * inside the pod. Reported, not acted on: this function only restarts the way
   * the driver allows.
   */
  const verdict = bootVerdict(bootBefore, await browserBootId(back.cdpEndpoint))
  console.log(
    '[browser:restart]',
    who,
    out.status,
    answers ? 'answers' : 'still not answering',
    verdict
  )
  return answers
    ? { ok: true, why: '' }
    : { ok: false, why: `came back but does not answer (${verdict})` }
}

/*
 * A DESK THAT STARTS THE BROWSER SAYS SO IN THE JOURNAL.
 *
 * The agent's tools journal every call, so a visit they open is explained by
 * the step that follows it. The desks (Reddit, engage, blog-share, rounds,
 * scenarios) drive the page over CDP and journal nothing, so a visit one of
 * them opened was a row with no step behind it: measured 2026-10-03, the
 * Reddit desk's hourly tick at 00:11:11 opened the owner's visit at 00:11:12,
 * and `tri browser doctor` showed "visit on record" while the newest journal
 * step was 22:47 the day before. Nobody could say who had opened it. `by`
 * names the desk; the tools leave it out and keep journaling their own steps.
 */
export async function startBrowserAsAgent(
  who: string,
  by?: string
): Promise<boolean> {
  const deps = agentStartDeps?.()
  if (!deps?.driver) return false
  const pool = await deps.getPool()
  await ensureBrowserSessions(pool)
  await ensureBrowserProfiles(pool)
  const t0 = Date.now()
  /* A desk tells the person once per quiet window (announce.ts). */
  const quiet = by
    ? !deskStartMayAnnounce(await lastAnnouncedDeskStart(pool, who), t0)
    : false
  const out = await open(pool, deps, deps.driver, who, 'agent', {
    by,
    quiet,
  })
  const ok = out.status < 300
  if (by)
    await recordStep(pool, who, {
      tool: 'browser_start',
      ok,
      ms: Date.now() - t0,
      detail: ok
        ? { by, ...(out.announced ? { announced: true } : {}) }
        : { by, error: `status ${out.status}` },
    })
  return ok
}

async function open(
  pool: Queryable,
  deps: BrowserDeps,
  driver: PodDriver,
  who: string,
  actor: Actor,
  /** Who started it, and whether to keep quiet about it (desk starts). */
  start: { by?: string; quiet?: boolean } = {}
): Promise<RouteResult & { announced?: boolean }> {
  const existing = await readSession(pool, who)
  if (existing?.podId && (await driver.alive(existing.podId))) {
    await touchSession(pool, who)
    return { status: 200, body: publicView(existing) }
  }
  /* A row pointing at a pod that is gone must not block a new one. */
  if (existing) await dropSession(pool, who)

  const session: BrowserSession = {
    telegramId: who,
    sessionId: deps.newToken(),
    podId: null,
    endpoint: null,
    cdpEndpoint: null,
    allowedAtMs: null,
    state: 'starting',
    viewToken: deps.newToken(),
    adminToken: deps.newToken(),
  }
  /*
   * The row is written BEFORE the pod starts, so a pod that comes up while
   * the process dies is still findable and stoppable. The other order leaves
   * a running browser with somebody's accounts that nothing has a name for.
   */
  await writeSession(pool, session)

  try {
    const pod = await driver.start({
      sessionId: session.sessionId,
      profileId: await profileIdFor(pool, who, deps.newToken),
      viewToken: session.viewToken,
      adminToken: session.adminToken,
    })
    const live: BrowserSession = {
      ...session,
      podId: pod.podId,
      endpoint: pod.endpoint,
      cdpEndpoint: pod.cdpEndpoint,
      /* The pod's own passwords win over the minted ones; see PodHandle. */
      viewToken: pod.viewToken || session.viewToken,
      adminToken: pod.adminToken || session.adminToken,
      state: 'live',
    }
    await writeSession(pool, live)
    /*
     * Remembered separately from the visit, because the visit's row is deleted
     * on purpose while the pod keeps running with this person's accounts in it
     * (pod-tenant.ts). Without this, "which of my networks are connected?"
     * answers "none" ten idle minutes later.
     */
    if (live.cdpEndpoint) {
      const { ensurePodTenants, rememberPodTenant } = await import(
        './pod-tenant'
      )
      await ensurePodTenants(pool)
      await rememberPodTenant(pool, live.cdpEndpoint, who)
    }
    /*
     * Announced AFTER the pod is up, so the button in Telegram leads to a
     * browser that exists. Announced before would race the person opening it.
     */
    const announced =
      !!deps.announcer &&
      !start.quiet &&
      (await announceBrowserStarted(deps.announcer, who, actor, start.by))
    return { status: 201, body: publicView(live), announced }
  } catch (err) {
    await dropSession(pool, who)
    return {
      status: 502,
      body: {
        ok: false,
        error: 'браузер не поднялся, попробуйте ещё раз', // cyrillic-ok: user-facing error
        detail: err instanceof Error ? err.message : String(err),
      },
    }
  }
}

/**
 * The kill switch. It must work when the row is stale, when the pod is
 * already gone, and when the driver throws -- a person asking to shut their
 * browser down gets it shut down, and never an error that leaves it running.
 */
async function close(
  pool: Queryable,
  driver: PodDriver,
  who: string
): Promise<RouteResult> {
  const existing = await readSession(pool, who)
  if (existing?.podId) {
    await driver.stop(existing.podId).catch(() => undefined)
  }
  await dropSession(pool, who)
  return { status: 200, body: { ok: true, state: 'none' } }
}

/**
 * Forget me. The pod goes down first -- wiping the disk under a running
 * browser would race Chromium's own writes and could leave half a profile,
 * which is worse than either outcome: it looks signed in and is not.
 *
 * The database row goes LAST, so a failure leaves a profile that can still be
 * named and retried rather than a nameless pile of somebody's cookies.
 */
/**
 * Make the pod's screen the shape of the box the person is watching in.
 *
 * Returns what the screen ACTUALLY became, which is not always what was
 * asked for: X snaps the width to a multiple of 8, and some sizes it simply
 * declines while answering 200 (screen.ts records the measurements). The
 * client draws its frame from this answer, so a refusal shows up as a frame
 * that keeps its old shape rather than one that lies about the picture.
 */
async function fit(
  pool: Queryable,
  who: string,
  url: string
): Promise<RouteResult> {
  const q = new URLSearchParams(url.split('?')[1] || '')
  const box = { width: Number(q.get('w')), height: Number(q.get('h')) }
  /* A hidden box is not asking for anything (screen.ts isVisibleBox). */
  if (!isVisibleBox(box))
    return { status: 200, body: { ok: true, ignored: 'hidden' } }
  const want = wantedScreen(box)

  const session = await readSession(pool, who)
  if (!session || session.state !== 'live' || !session.endpoint) {
    return { status: 409, body: { ok: false, error: 'no browser is running' } }
  }

  try {
    const got = await fitDesktop(
      {
        endpoint: session.endpoint,
        adminToken: session.adminToken,
        cdpEndpoint: session.cdpEndpoint,
      },
      want
    )
    return { status: 200, body: { ok: true, screen: got } }
  } catch (e) {
    /*
     * A browser that will not resize is still a browser. The person keeps
     * watching at whatever shape it has, and the frame keeps its own.
     */
    return {
      status: 502,
      body: { ok: false, error: e instanceof Error ? e.message : String(e) },
    }
  }
}

async function wipe(
  pool: Queryable,
  driver: PodDriver,
  who: string
): Promise<RouteResult> {
  const existing = await readSession(pool, who)
  if (existing?.podId) {
    await driver.stop(existing.podId).catch(() => undefined)
  }
  await dropSession(pool, who)

  const profileId = await readProfileId(pool, who)
  if (!profileId) return { status: 200, body: { ok: true, state: 'none' } }

  try {
    await driver.wipeProfile(profileId)
  } catch (err) {
    return {
      status: 502,
      body: {
        ok: false,
        error: 'браузер закрыт, но профиль стереть не удалось', // cyrillic-ok: user-facing error
        detail: err instanceof Error ? err.message : String(err),
      },
    }
  }
  await forgetProfile(pool, who)
  return { status: 200, body: { ok: true, state: 'none', wiped: true } }
}

async function personTypes(
  pool: Queryable,
  deps: BrowserDeps,
  who: string,
  req: { url?: string; method?: string },
  send: boolean
): Promise<RouteResult> {
  const session = await readSession(pool, who)
  if (!session || session.state !== 'live' || !session.cdpEndpoint) {
    return {
      status: 409,
      body: { ok: false, error: 'сначала откройте браузер' }, // cyrillic-ok: user-facing error
    }
  }
  const io = deps.typeIo ?? cdpTypeIo
  let focus: Focus
  try {
    focus = await io.focus(session.cdpEndpoint)
  } catch {
    return {
      status: 502,
      body: { ok: false, error: 'the browser did not answer' },
    }
  }
  if (!send) return { status: 200, body: { ok: true, focus } }

  if (!deps.readBody) {
    return { status: 501, body: { ok: false, error: 'typing is not wired' } }
  }
  let wanted: ReturnType<typeof parseTypeBody>
  try {
    wanted = parseTypeBody(await deps.readBody(req, MAX_TYPE_BODY_BYTES))
  } catch (e) {
    /* parseTypeBody throws only its own fixed sentences, never the text. */
    return {
      status: 400,
      body: { ok: false, error: e instanceof Error ? e.message : 'bad body' },
    }
  }
  if (wanted.text && !canTypeInto(focus)) {
    return {
      status: 409,
      body: {
        ok: false,
        focus,
        error: 'нажмите в поле на странице, куда вводить', // cyrillic-ok: user-facing error
      },
    }
  }
  /* The person is driving now: the agent stands still (sessions.ts). */
  await setWheel(pool, who, 'person').catch(() => {})
  try {
    if (wanted.key || wanted.scroll) {
      await io.press?.(session.cdpEndpoint, wanted.key, wanted.scroll)
    }
    if (wanted.text || wanted.enter) {
      await io.insert(session.cdpEndpoint, wanted.text, wanted.enter)
    }
  } catch {
    return {
      status: 502,
      body: { ok: false, error: 'the browser did not take it' },
    }
  }
  /* An agent waiting for this (browser_ask_input) learns that it came. */
  if (wanted.text) {
    markTyped(who, {
      chars: wanted.text.length,
      field: focus.field,
      enter: wanted.enter,
    })
  }
  /* Where it went and how long it was. Never the text. */
  return {
    status: 200,
    body: { ok: true, focus, typed: wanted.text.length, enter: wanted.enter },
  }
}

async function bringLogins(
  pool: Queryable,
  deps: BrowserDeps,
  who: string,
  req: { url?: string; method?: string }
): Promise<RouteResult> {
  const session = await readSession(pool, who)
  if (!session || session.state !== 'live' || !session.cdpEndpoint) {
    return {
      status: 409,
      body: {
        ok: false,
        error: 'сначала откройте браузер', // cyrillic-ok: user-facing error
      },
    }
  }
  if (!deps.readBody) {
    return { status: 501, body: { ok: false, error: 'import is not wired' } }
  }

  let parsed: ReturnType<typeof parseCookieExport>
  try {
    parsed = parseCookieExport(await deps.readBody(req, MAX_IMPORT_BYTES))
  } catch (e) {
    /* The parser's own words, which never contain a value. */
    return {
      status: 400,
      body: { ok: false, error: e instanceof Error ? e.message : 'bad file' },
    }
  }
  if (parsed.cookies.length === 0) {
    return {
      status: 400,
      body: {
        ok: false,
        error: 'no usable cookies in this file',
        skipped: parsed.skipped,
      },
    }
  }

  try {
    await (deps.importCookies ?? importCookies)(
      session.cdpEndpoint,
      parsed.cookies
    )
  } catch {
    return {
      status: 502,
      body: { ok: false, error: 'the browser did not take them' },
    }
  }
  /*
   * PROOF OF THE WORK, NOT JUST OF THE IMPORT. `imported` says the browser
   * took the cookies -- the process half, the same claim `reachable` makes on
   * /api/browser/tabs (#3152). It does not say a single network is actually
   * signed in. So read the pod's cookies back and report which networks the
   * import lit up. Never throws: the import already succeeded, and a login
   * cookie proves the browser HOLDS a login, not that the site still honours
   * it (logins.ts) -- so a read that fails leaves `signedIn` ABSENT, never a
   * false empty list that would read as "nothing worked".
   */
  let signedIn: string[] | undefined
  try {
    const read =
      deps.readLogins ?? ((cdp: string) => readLogins(cdp, Date.now()))
    const logins = await read(session.cdpEndpoint)
    signedIn = logins.filter(n => n.state === 'signed_in').map(n => n.name)
  } catch {
    signedIn = undefined
  }
  /* Counts and site names. Never a value. */
  return {
    status: 200,
    body: {
      ok: true,
      imported: parsed.cookies.length,
      skipped: parsed.skipped,
      sites: sitesOf(parsed.cookies),
      ...(signedIn !== undefined ? { signedIn } : {}),
    },
  }
}
