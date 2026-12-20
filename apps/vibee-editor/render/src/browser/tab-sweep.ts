/**
 * A TAB IS A PROCESS, AND THE POD CAN COUNT TO A THOUSAND.
 *
 * Measured 2026-09-27 on the owner's pod. The profile had grown to 27 open
 * tabs. On a restart Chromium restored all of them at once, every renderer
 * forked, and the container's PID cgroup ran out: `pids.max = 1000`,
 * `crun: fork: Resource temporarily unavailable`, no shell, no CDP list. Worse
 * than the outage, it did not end with it -- the zygote never recovered. Tabs
 * that were already running kept answering, and every NEW tab hung forever,
 * which is how a signed-in Reddit account came to look like a broken login for
 * a day. Only `supervisorctl restart chromium` cured it.
 *
 * So the ceiling is real, it is reached by accumulation, and the thing that
 * accumulates is tabs nobody closed.
 *
 * ── WHY THIS EXISTS NEXT TO tab-budget.ts ─────────────────────────────────
 *
 * `tab-budget.ts` caps the tabs THE AGENT OPENED, from a list it keeps in
 * memory, at the moment it opens one. Both halves of that leak: the list dies
 * with the process (render is deployed many times a day), and it never knew
 * about the tabs the PERSON opened or the ones Chromium restored. Twenty-seven
 * tabs accumulated with that budget already in place. This sweep asks the
 * browser what is actually open instead of remembering, so a restart cannot
 * lose the count.
 *
 * ── WHAT IS NEVER CLOSED ──────────────────────────────────────────────────
 *
 * The tab the agent chose to work in (front-page.ts), and the oldest tab of
 * each origin. That second rule is the person's protection: a duplicate is
 * almost always the agent opening r/FPGA for the sixth time, while the first
 * one is the tab the person opened themselves and may be looking at. The
 * order of `/json/list` is creation order -- activating a tab does not reorder
 * it, measured in front-page.ts -- so "first of its origin" really is the
 * oldest one.
 *
 * And never everything: a browser with no tabs at all looks broken to the
 * person watching it, so at least one page always survives.
 *
 * THE PROFILE IS NOT TOUCHED. Closing a tab signs nobody out; the cookies are
 * the profile's, not the tab's.
 *
 * WHY THE NUMBER REPORTED IS TABS AND NOT `pids.current`. The ceiling is a
 * PID ceiling, so PIDs would be the honest gauge -- and they are in the POD's
 * cgroup, not in this container's, with no shell between the two. Reading them
 * would need a new endpoint on the pod, which is a bigger promise than this
 * sweep needs: tabs are what we can count, tabs are what we control, and the
 * whole measured path from 27 tabs to a browser that cannot fork is tabs.
 */
import { isRealPage } from './front-page'
import type { Queryable } from './sessions'

/**
 * How many pages may stay open. Arithmetic, not taste: the wedge happened at
 * 27 pages against `pids.max = 1000`, and 9 pages measured 527 PIDs of the
 * same 1000 -- roughly 250 for the browser itself and some 30 per renderer.
 * Twelve leaves the ceiling a wide margin and is more tabs than a person
 * watching one screen works in.
 */
export const TAB_CAP = 12

export interface SweepPage {
  id: string
  type?: string
  url: string
}

export interface Doomed {
  id: string
  url: string
  why: 'duplicate' | 'over cap'
}

export interface SweepPlan {
  close: Doomed[]
  /** How many pages would be left open. */
  left: number
}

/**
 * THE ORIGIN A TAB BELONGS TO, for the purpose of calling two tabs the same
 * page. Compared as origins because that is what a duplicate is: ten
 * `reddit.com/r/...` tabs are ten renderers of one site. Anything without an
 * origin of its own -- `about:blank` most of all, which the agent leaves
 * behind whenever an open goes wrong -- is keyed by its own text, so blanks
 * collapse into one blank and a `data:` page is not mistaken for it.
 */
function groupOf(url: string): string {
  try {
    const o = new URL(url).origin
    return o && o !== 'null' ? o : url
  } catch {
    return url
  }
}

/**
 * Which tabs should go, and why. Pure: the caller lists and closes, so the
 * rule is testable without a pod.
 */
export function planTabSweep(
  targets: readonly SweepPage[],
  keepIds: readonly string[] = [],
  cap: number = TAB_CAP
): SweepPlan {
  const pages = targets.filter(t => isRealPage({ ...t, type: t.type ?? '' }))
  const spare = new Set(keepIds)
  const close: Doomed[] = []
  const survivors: SweepPage[] = []
  const seen = new Set<string>()

  for (const p of pages) {
    const group = groupOf(p.url)
    if (!seen.has(group) || spare.has(p.id)) {
      seen.add(group)
      survivors.push(p)
      continue
    }
    close.push({ id: p.id, url: p.url, why: 'duplicate' })
  }

  /*
   * Still too many distinct sites open. The newest go first: an old tab is
   * more likely to be the person's, and the agent's leftovers are always the
   * recent ones. A protected tab is passed over rather than counted out.
   */
  const room = Math.max(1, cap)
  for (let i = survivors.length - 1; i >= 0 && survivors.length > room; i--) {
    const p = survivors[i]
    if (spare.has(p.id)) continue
    close.push({ id: p.id, url: p.url, why: 'over cap' })
    survivors.splice(i, 1)
  }

  return { close, left: survivors.length }
}

/**
 * ROOM FOR ONE MORE, DECIDED BEFORE THE TAB IS MADE.
 *
 * A cap enforced only by a clock is not a cap. Measured live 2026-09-27, by
 * doing it: the pod held 14 pages, `browser_open` made the fifteenth, and
 * Chromium stopped being a browser -- `browser_status` answered
 * `running: false` within seconds, `/api/browser/watch` caught it one minute
 * later ("NOT answering for 1m"), and `/json/list` went on answering with the
 * old list, which is the wedge this file's header describes. The periodic
 * sweep was in place and green the whole time; it simply had not come round
 * yet, and nothing in the open path asked how many tabs were already open.
 *
 * So the question moves to where the tab is made: what must go for there to
 * be room for one more. `cap - 1` and not `cap`, because the tab we are about
 * to open is the one the room is for.
 *
 * WHY THIS IS NOT `planTabSweep` WITH `cap - 1`. That plan also closes every
 * duplicate, which is right on a clock and wrong here: two tabs of one origin
 * is a mailbox and the letter open beside it, and an agent that loses the
 * second one every time it opens the first cannot read a code out of an email.
 * So this asks the narrower question -- what must go for there to be room --
 * and only reaches for a tab when the count says it must. Among the tabs it
 * does have to spend, a duplicate goes before a site open only once, and the
 * newest goes before an older one: the old tab is more likely the person's.
 *
 * `forUrl` IS THE ONE THING THAT MUST NOT BE SPENT, and the paragraph above is
 * why. Measured 2026-09-27, half an hour after shipping this function, by
 * walking into it: mid-way through a Habr sign-in I opened a second
 * `account.habr.com` page, the pod was at the cap, and the tab this spent to
 * make room was the token-bearing page I was signing in on. The rule "a
 * duplicate goes first" is right on a clock and became wrong the moment the
 * duplicate was of the very site being opened -- which is the mailbox case
 * written out above, one step further along. So tabs of the group we are
 * opening are spent LAST, after every other origin, duplicates included.
 */
export function roomForOne(
  targets: readonly SweepPage[],
  keepIds: readonly string[] = [],
  cap: number = TAB_CAP,
  forUrl?: string
): Doomed[] {
  const pages = targets.filter(t => isRealPage({ ...t, type: t.type ?? '' }))
  const mustGo = pages.length - (Math.max(1, cap) - 1)
  if (mustGo <= 0) return []

  const spare = new Set(keepIds)
  const seen = new Set<string>()
  const dupes: SweepPage[] = []
  const singles: SweepPage[] = []
  for (const p of pages) {
    const group = groupOf(p.url)
    if (seen.has(group)) dupes.push(p)
    else {
      seen.add(group)
      singles.push(p)
    }
  }
  const isDupe = new Set(dupes.map(p => p.id))

  /* The site we are opening goes to the back of every queue. */
  const target = forUrl ? groupOf(forUrl) : null
  const mine = (p: SweepPage) => target !== null && groupOf(p.url) === target
  const spend = [
    ...dupes.filter(p => !mine(p)).reverse(),
    ...singles.filter(p => !mine(p)).reverse(),
    ...dupes.filter(mine).reverse(),
    ...singles.filter(mine).reverse(),
  ]

  const close: Doomed[] = []
  for (const p of spend) {
    if (close.length >= mustGo) break
    if (spare.has(p.id)) continue
    /* Never the last page: a browser with no tabs looks broken to the person. */
    if (pages.length - close.length <= 1) break
    close.push({
      id: p.id,
      url: p.url,
      why: isDupe.has(p.id) ? 'duplicate' : 'over cap',
    })
  }
  return close
}

export interface SweepIo {
  list: (cdp: string) => Promise<SweepPage[]>
  close: (cdp: string, id: string) => Promise<void>
}

export interface PodSweep {
  /** Whose pod it was, or `UNCLAIMED` when no session row names it. */
  who: string
  closed: number
  left: number
  /** What was closed, by `namesOfClosed`; empty when nothing was. */
  gone: string
}

/**
 * WHERE A CLOSED TAB WAS, for a log line. Host only: a path can carry a
 * one-time token (Instagram's two-step URL does), and the log is read by more
 * people than the browser is. Pure.
 *
 * Why a log names it at all: on 2026-10-03 the line said "closed 0" and
 * nothing more, so whether the sweep -- or room-making before an open -- had
 * closed the composer a desk was typing in could not be told from the log.
 */
export function whereItWas(url: string): string {
  try {
    const u = new URL(url)
    if (u.host)
      return /^https?:$/.test(u.protocol) ? u.host : `${u.protocol}//${u.host}`
    return `${u.protocol}${u.pathname.slice(0, 24)}`
  } catch {
    return '(unreadable address)'
  }
}

/** "x.com (duplicate), chrome://newtab (over cap)". Pure. */
export function namesOfClosed(closed: readonly Doomed[]): string {
  return closed.map(d => `${whereItWas(d.url)} (${d.why})`).join(', ')
}

/**
 * THE POD NOBODY IS NAMED ON.
 *
 * On platform a pod is a service somebody provisioned once, and `stop` on that
 * driver cannot stop anything (pod-driver.ts says so plainly). So the idle
 * reaper drops the session row after ten quiet minutes and the browser keeps
 * running -- with the person's logins still in it, and nothing left in the
 * database that names it.
 *
 * That is the state the 27-tab wedge grew in, and a sweep that walks only
 * `browser_sessions` is blind in exactly that state: measured 2026-09-27,
 * minutes after this sweep was deployed, the table held zero rows while the
 * pod held nine pages. The deployment's own configured pod is therefore swept
 * by address, not by row.
 */
export const UNCLAIMED = '(unclaimed pod)'

/** Same pod, written two ways. Pure. */
function sameEndpoint(a: string, b: string): boolean {
  const bare = (s: string) =>
    s
      .trim()
      .replace(/^[a-z]+:\/\//i, '')
      .replace(/\/+$/, '')
      .toLowerCase()
  return !!bare(a) && bare(a) === bare(b)
}

/** One pod. A tab that refuses to close is left for the next pass. */
export async function sweepPodTabs(
  cdp: string,
  keepIds: readonly string[],
  io: SweepIo,
  cap: number = TAB_CAP
): Promise<{ closed: Doomed[]; left: number }> {
  const plan = planTabSweep(await io.list(cdp), keepIds, cap)
  const closed: Doomed[] = []
  for (const t of plan.close) {
    try {
      await io.close(cdp, t.id)
      closed.push(t)
    } catch {
      /* Left open on purpose: the next pass sees it again. */
    }
  }
  return { closed, left: plan.left + (plan.close.length - closed.length) }
}

/**
 * Every live pod, once, reported whether or not anything was closed -- the
 * caller decides what is worth a line, and a tidy pod is still evidence that
 * the sweep ran. A pod that cannot be listed is skipped in silence: it is
 * either starting or already in the trouble the health check reports, and
 * neither is this sweep's business to announce.
 */
export interface PodJob {
  who: string
  cdp: string
  /** Tab ids this pod must not lose, whatever the plan says. */
  keep: string[]
}

/**
 * Every pod worth looking at: the rows, plus this deployment's own pod even
 * when no row names it. One list, used by the sweep and by the read-only view,
 * so the two can never disagree about which pods exist.
 *
 * @param alsoCdp this deployment's provisioned pod (`BROWSER_POD_CDP`) -- see
 * UNCLAIMED. Absent on a deployment that starts a pod per session, where a pod
 * with no row really is gone.
 */
export async function podsToSweep(
  pool: Queryable,
  alsoCdp?: string
): Promise<PodJob[]> {
  const { rows } = await pool.query(
    `SELECT telegram_id, cdp_endpoint FROM browser_sessions
      WHERE state = 'live' AND cdp_endpoint IS NOT NULL`,
    []
  )
  const { chosenFrontsOf } = await import('./front-page')
  /*
   * A tab a desk is working in is not a duplicate yet: the composer on
   * x.com/compose/post beside x.com/home was closed mid-thread by this clock
   * (desk-page.ts). Target ids are unique, so every job may carry them all.
   */
  const { deskTabsHeld } = await import('./desk-page')
  const desks = deskTabsHeld()
  const jobs: PodJob[] = rows.map(row => {
    const telegramId = String(row.telegram_id)
    /* Every lane's chosen tab (lanes.ts): a lane's window is working too. */
    return {
      who: telegramId,
      cdp: String(row.cdp_endpoint),
      keep: [...chosenFrontsOf(telegramId), ...desks],
    }
  })
  /*
   * No chosen tab for the unclaimed pod: with no row, no agent holds a session
   * on it, so there is none to spare -- only what a desk is working in. The
   * person's own tabs are still protected by the oldest-of-each-origin rule,
   * which is the protection that matters when we cannot tell whose tab is
   * whose.
   */
  const named = (alsoCdp || '').trim()
  if (named && !jobs.some(j => sameEndpoint(j.cdp, named)))
    jobs.push({ who: UNCLAIMED, cdp: named, keep: desks })
  return jobs
}

export interface PodTabView {
  who: string
  /** Real pages open now. */
  pages: number
  /** How many distinct sites those pages are. */
  origins: number
  cap: number
  /** What the next sweep would close, and why -- without closing it. */
  wouldClose: Doomed[]
  /**
   * The target list answered. This is a claim about the BROWSER PROCESS only:
   * `/json/list` is served by it and keeps answering while every renderer is
   * stuck. See `answers` for whether a page can still do anything.
   */
  reachable: boolean
  /**
   * A real page evaluated a trivial expression.
   *
   * `null` means nobody asked -- no prober was passed, or there was no page to
   * ask. Nothing else in this shape can express "unknown", and the wedge this
   * whole view exists to expose is exactly the state where `reachable` is true
   * and this is false.
   */
  answers: boolean | null
}

/**
 * HOW CLOSE IS THE POD TO THE CEILING, WITHOUT TOUCHING ANYTHING.
 *
 * The wedge was a number nobody could see: 27 tabs looked exactly like 9 from
 * outside, and the first sign of trouble was a signed-in account that behaved
 * like a broken login. This is that number, on demand (`tri browser`), so it can
 * be read before it becomes an outage rather than after.
 *
 * AND A LIST THAT ANSWERS IS NOT A BROWSER THAT WORKS. `/json/list` is served
 * by the browser process, so it keeps answering cheerfully while every renderer
 * is stuck -- measured on 2026-09-27, when this view reported `reachable: true`
 * about a Chromium that could not do anything. So an optional prober is asked
 * to evaluate a trivial expression on one real page. That is the difference
 * between "the pod is up" and "the pod can act", and only the second one is
 * what a caller means when it asks whether the browser is alive.
 */
export async function viewEveryPodTabs(
  pool: Queryable,
  list: SweepIo['list'],
  alsoCdp?: string,
  cap: number = TAB_CAP,
  probe?: (cdp: string, targetId: string) => Promise<unknown>
): Promise<PodTabView[]> {
  const out: PodTabView[] = []
  for (const job of await podsToSweep(pool, alsoCdp)) {
    try {
      const targets = await list(job.cdp)
      const plan = planTabSweep(targets, job.keep, cap)
      const pages = targets.filter(t =>
        isRealPage({ ...t, type: t.type ?? '' })
      )
      out.push({
        who: job.who,
        pages: pages.length,
        origins: new Set(pages.map(p => groupOf(p.url))).size,
        cap,
        wouldClose: plan.close,
        reachable: true,
        answers: await pageAnswers(job.cdp, pages[0]?.id, probe),
      })
    } catch {
      out.push({
        who: job.who,
        pages: 0,
        origins: 0,
        cap,
        wouldClose: [],
        reachable: false,
        /*
         * Not `false`: the list never answered, so no page was ever asked.
         * Calling that "does not answer" would invent evidence.
         */
        answers: null,
      })
    }
  }
  return out
}

/**
 * Did one page do something, or is this only a hopeful `null`?
 *
 * Deliberately swallows the failure into `false`. The caller wants the verdict,
 * and the ways a wedged renderer refuses are many and uninteresting: a socket
 * that never opens, a `Runtime.evaluate` that never returns, a target that
 * disappeared between the list and the question.
 */
async function pageAnswers(
  cdp: string,
  targetId: string | undefined,
  probe?: (cdp: string, targetId: string) => Promise<unknown>
): Promise<boolean | null> {
  if (!probe || !targetId) return null
  try {
    return (await probe(cdp, targetId)) === 2
  } catch {
    return false
  }
}

export async function sweepEveryPod(
  pool: Queryable,
  io: SweepIo,
  cap: number = TAB_CAP,
  alsoCdp?: string
): Promise<PodSweep[]> {
  const jobs = await podsToSweep(pool, alsoCdp)
  const out: PodSweep[] = []
  for (const job of jobs) {
    try {
      const done = await sweepPodTabs(job.cdp, job.keep, io, cap)
      out.push({
        who: job.who,
        closed: done.closed.length,
        left: done.left,
        gone: namesOfClosed(done.closed),
      })
    } catch {
      /* Not a browser right now. Nothing to tidy, nothing to say. */
    }
  }
  return out
}
