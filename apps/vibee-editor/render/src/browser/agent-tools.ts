import { createHash, randomUUID } from 'node:crypto'
import { addFrame, FILMED_TOOLS, TICK_MS, TICK_IDLE_MS } from './film'
import { cdpTypeIo, centerProbe } from './person-type'
import { findProbe, foundOf } from './find-target'
import { askForInput, asKind, optionsFor, waitForAnswer } from './input-request'
/**
 * THE REASON AN AGENT DID NOT KNOW THE BROWSER EXISTED.
 *
 * Everything else built for the remote browser faces the person: the pod, the
 * viewer, the tab, the glow, the notification. An agent had no way to learn
 * there was a browser at all, let alone use it -- so the owner asked, quite
 * reasonably, why it did not know.
 *
 * These are that answer, and they are deliberately NOT a second MCP server.
 * They join `TOOLS`, the registry every agent already reaches through `/mcp`,
 * so an agent that was connected yesterday sees them today without being
 * told. A separate endpoint would have been one more thing nobody knew about.
 *
 * ── WHAT AN AGENT MAY AND MAY NOT DO HERE ─────────────────────────────────
 *
 * It drives the SAME browser the person watches. Not a copy, not a headless
 * twin: every click is visible to them, and they can take the wheel mid-task.
 * That is the safety property the whole architecture rests on, and it is why
 * there is no "invisible mode" here and never will be.
 *
 * The browser is the person's, and the tools only ever reach the session of
 * the caller's own `telegramId`. There is no argument for "whose browser":
 * an agent cannot name somebody else's, because it is never asked.
 *
 * WHAT IS MISSING, on purpose and stated: nothing here asks permission before
 * an irreversible action. A tool that sends, pays or deletes is one `click`
 * away, and the confirmation channel is not built yet
 * (docs/architecture/remote-browser-per-user.md §4.5). Until it is, an agent
 * with these tools is trusted exactly as far as the person trusts it.
 */

import type { AgentTool, ToolContext } from '../agent/tools'
import { DOORS, playbookFor } from './sign-in'
import {
  ensureApprovals,
  askFor,
  readApproval,
  newApprovalToken,
  APPROVAL_TTL_MS,
} from './approvals'
import {
  readSession,
  markAllowed,
  personHasTheWheel,
  touchSession,
  type BrowserSession,
  type Queryable,
} from './sessions'
import { agentMayOpen, mayAct, placeOf } from './guard'
import {
  FRAMES_PROBE,
  addressesOfAct,
  blockedEmbed,
  embeddedUrls,
  focused,
  frameTargetsOf,
  framesOf,
  framesOfTarget,
  isWeb,
  landing,
  under,
  type SeenFrame,
} from './embedded'
import {
  UNREADABLE_LIST,
  blockedError,
  ruleFor,
  setSiteRule,
  siteRulesOf,
  veilTab,
  type SiteRuleRow,
} from './site-rules'
import { desktopShot } from './screen'
import { recordStep, stepOf } from './journal'
import { askVision, shrinkJpeg, visionConfig } from '../agent/media-vision'
import {
  frontPage,
  listTargets as listTargetsForFront,
  newPage,
  closePage,
  activatePage,
  listTargets,
  evaluateOn,
  frameAtPoint,
  clickAt,
  typeText,
  screenshot,
  pageUrl,
} from './cdp'
import type { CdpTarget } from './cdp'
import { overBudget } from './tab-budget'
import { noteErrandTab } from './errand'
import { PRESS_PROBE, hintOf, pressListOf } from './press-list'
import { goesBack } from '../spec/browser-errand.logic'
import { NOT_PAINTED_NOTE, PAINT_PROBE, waitForPaint } from './paint-wait'
import { shapeOfTabs } from './tab-shape'
import {
  claimTidyAsk,
  planClose,
  rememberTidyAsk,
  tidyCandidates,
  tidyQuestion,
  TIDY_TTL_MS,
  openTidyAsk,
} from './tab-tidy'
import { learnedLabel, rememberPress, worthTrying } from './recipes'
import { LOGINS_NOTE, NETWORKS, loginsOfPerson } from './logins'
import {
  MAIN_LANE,
  chosenFront,
  chosenFrontsOf,
  chosenLaneFront,
  forgetFront,
  pickFront,
  rememberFront,
  rememberLaneFront,
} from './front-page'
import { claimLane, openInLane, pickLaneFront } from './lanes'
import { closeWindow, goTo, openWindow, type DeskWindowDeps } from './windows'

/** The chat lane this call runs in (lanes.ts); no lane is the main one. */
const laneOf = (ctx: ToolContext): string => ctx.lane ?? MAIN_LANE

/**
 * THE GUARD AN AGENT CANNOT DRIVE PAST.
 *
 * Reading is always allowed. ACTING -- clicking, typing, running code -- is
 * refused on a page where a wrong move costs money or reaches other people,
 * unless the person said yes in the last few minutes (guard.ts explains why
 * the rule is about place and not about the action).
 *
 * The refusal names the tool to call next, because an agent told only "no"
 * tries again, tries differently, and eventually tries something worse.
 */
async function mustBeAllowedToAct(
  ctx: ToolContext,
  cdp: string,
  targetId: string
): Promise<void> {
  const url = await urlOfTab(cdp, targetId)
  const session = await readSession(
    ctx.pool as unknown as Queryable,
    ctx.telegramId
  )
  /*
   * The person's own list (site-rules.ts): block is final, ask is a bank.
   * An unreadable list refuses every act, a yes included: browser_evaluate
   * reads the page as well as acting on it, and we do not know where they
   * said never.
   */
  const rules = await siteRulesOf(
    ctx.pool as unknown as Queryable,
    ctx.telegramId
  )
  if (rules === null) throw new Error(UNREADABLE_LIST)
  mustNotBeOn(url, rules)
  const verdict = mayAct({
    /* No page found means we cannot see where we are, and guard.ts refuses. */
    url: url ?? '',
    allowedAtMs: session?.allowedAtMs ?? null,
    allowedHost: session?.allowedHost ?? null,
    nowMs: Date.now(),
    alsoSensitive: url !== null && ruleFor(url, rules) === 'ask',
  })
  if (verdict.allowed) return
  throw needsPermission(verdict.where)
}

function needsPermission(where: string, inFrame = false): Error {
  return new Error(
    `acting on ${where}${inFrame ? ' (a frame embedded in this page)' : ''} ` +
      "needs the person's permission first. " +
      'Call browser_ask_permission with one sentence saying exactly what ' +
      'you are about to do, wait for "allowed", then try again. Reading ' +
      '(browser_read, browser_screenshot) works without it.'
  )
}

/*
 * Chromium's own list is the only witness of a cross-origin frame the page
 * hides from its script. Read as "no frames" when it failed, it let a press
 * or a shot through on a page embedding a blocked site.
 */
const UNLISTED_FRAMES =
  "this page's frames could not be listed, so where the act lands is " +
  'unknown; nothing was done. Try again in a moment.'

async function framesListed(cdp: string): Promise<CdpTarget[]> {
  return await listTargets(cdp).catch(() => {
    throw new Error(UNLISTED_FRAMES)
  })
}

/**
 * The frames of a page, both ways (embedded.ts). `probed` is false when the
 * page did not answer the probe: then only Chromium's own list is known.
 * An unreadable list throws: it never reads as "no frames".
 */
async function framesNow(
  cdp: string,
  targetId: string,
  targets?: CdpTarget[]
): Promise<{ frames: SeenFrame[]; oopif: string[]; probed: boolean }> {
  const listed = targets ?? (await framesListed(cdp))
  const oopif = framesOfTarget(listed, targetId)
  const raw = await evaluateOn(cdp, targetId, FRAMES_PROBE).then(
    r => ({ r }),
    () => null
  )
  return { frames: raw ? framesOf(raw.r) : [], oopif, probed: raw !== null }
}

/**
 * WHERE A PRESS AT x,y REACHES. Chromium's own hit-test first (cdp.ts
 * frameAtPoint): the top page reaches nothing extra; a frame reaches its
 * current address, and a cross-origin frame also every frame inside it (the
 * hit-test stops at its door). A frame whose address nobody can name, or a
 * hit-test that failed, falls back to the probe -- closed: every frame
 * Chromium lists that the probe cannot account for is in reach.
 */
async function reachOfPress(
  cdp: string,
  targetId: string,
  x: number,
  y: number,
  targets: CdpTarget[]
): Promise<string[]> {
  const hit = await frameAtPoint(cdp, targetId, x, y).catch(() => null)
  if (hit?.frameId === targetId) return []
  if (hit) {
    const listed = targets.find(t => t.id === hit.frameId)
    const own = listed?.url ?? hit.url
    if (own) {
      const inner = listed ? framesOfTarget(targets, hit.frameId) : []
      return [...new Set([own, ...inner])].filter(isWeb)
    }
  }
  const { frames, oopif, probed } = await framesNow(cdp, targetId, targets)
  return probed
    ? addressesOfAct(frames, oopif, under(x, y))
    : oopif.filter(isWeb)
}

/** Does focus sit in this frame? Asked in the frame's OWN world; unknown = yes. */
async function focusIsIn(cdp: string, frameTargetId: string): Promise<boolean> {
  return await evaluateOn(cdp, frameTargetId, 'document.hasFocus()').then(
    v => v !== false,
    () => true
  )
}

/**
 * AN ACT INSIDE A FRAME IS JUDGED WHERE THE FRAME IS (embedded.ts): the
 * Stripe frame on a shop is stripe.com, and the shop's address said nothing
 * about it. Called after mustBeAllowedToAct, which judged the tab. `at` is
 * the point of a press, or 'focus' for typing.
 *
 * Typing has no hit-test, so its reach is the probe's focused frame plus
 * every frame the probe cannot account for, and then every cross-origin
 * frame that would need a yes (or is blocked) is asked in its own world
 * whether focus is in it: the embedding page can hide focus from its own
 * script (a closed shadow root retargets activeElement to the host), not
 * from the frame. Only risky frames are asked, so a page of harmless ad
 * frames costs no extra calls.
 */
async function mustBeAllowedInFrame(
  ctx: ToolContext,
  cdp: string,
  targetId: string,
  at: { x: number; y: number } | 'focus'
): Promise<void> {
  const targets = await framesListed(cdp)
  const kids = frameTargetsOf(targets, targetId).filter(t => isWeb(t.url))
  let reach: string[]
  if (at === 'focus') {
    const { frames, oopif, probed } = await framesNow(cdp, targetId, targets)
    reach = probed
      ? addressesOfAct(frames, oopif, focused)
      : oopif.filter(isWeb)
  } else {
    reach = await reachOfPress(cdp, targetId, at.x, at.y, targets)
  }
  if (!reach.length && (at !== 'focus' || !kids.length)) return
  const pool = ctx.pool as unknown as Queryable
  const rules = await siteRulesOf(pool, ctx.telegramId)
  if (rules === null) throw new Error(UNREADABLE_LIST)
  const session = await readSession(pool, ctx.telegramId)
  /* A yes given on this tab covers the frames the person saw on it. */
  const tabUrl = targets.find(t => t.id === targetId)?.url ?? null
  const verdictOf = (url: string) =>
    mayAct({
      url,
      allowedAtMs: session?.allowedAtMs ?? null,
      allowedHost: session?.allowedHost ?? null,
      tabUrl,
      nowMs: Date.now(),
      alsoSensitive: ruleFor(url, rules) === 'ask',
    })
  if (at === 'focus') {
    for (const k of kids) {
      if (reach.includes(k.url)) continue
      const risky =
        ruleFor(k.url, rules) === 'block' || !verdictOf(k.url).allowed
      if (risky && (await focusIsIn(cdp, k.id))) reach.push(k.url)
    }
  }
  const blocked = blockedEmbed(reach, rules)
  if (blocked) throw embeddedBlocked(blocked)
  for (const url of reach) {
    const verdict = verdictOf(url)
    if (!verdict.allowed) throw needsPermission(verdict.where, true)
  }
}

function embeddedBlocked(url: string): Error {
  const e = blockedError(url)
  e.message +=
    ' It is embedded in this page as a frame, so the page is not shot and ' +
    'nothing is pressed or typed into that frame; browser_read reads the ' +
    "page's own text."
  return e
}

/**
 * NOT EVEN A LOOK, FRAMES INCLUDED. A page shot shows what its frames show,
 * so a page embedding a blocked site is not shot. Only when the list blocks
 * something: with no block there is nothing to find, and no extra call.
 */
async function mustNotEmbedBlocked(
  ctx: ToolContext,
  cdp: string,
  targetId: string
): Promise<void> {
  const rules = await siteRulesOf(
    ctx.pool as unknown as Queryable,
    ctx.telegramId
  )
  if (rules === null) throw new Error(UNREADABLE_LIST)
  if (!rules.some(r => r.rule === 'block')) return
  const { frames, oopif } = await framesNow(cdp, targetId)
  const blocked = blockedEmbed(embeddedUrls(frames, oopif), rules)
  if (blocked) throw embeddedBlocked(blocked)
}

/*
 * The tab's address; null when the tab list could not be read or the tab is
 * not in it. Never '' for "unknown": ruleFor('') is null, and an unknown
 * place read as "no rule" let a read through on a blocked tab.
 */
async function urlOfTab(cdp: string, targetId: string): Promise<string | null> {
  const targets = await listTargets(cdp).catch(() => null)
  return targets?.find(t => t.id === targetId)?.url ?? null
}

/*
 * A place we cannot name is blocked as soon as the list blocks anything: we
 * cannot tell it is not the site they said never to.
 */
function mustNotBeOn(url: string | null, rules: SiteRuleRow[]): void {
  if (url === null) {
    if (rules.some(r => r.rule === 'block')) throw new Error(UNKNOWN_TAB)
    return
  }
  if (ruleFor(url, rules) === 'block') throw blockedError(url)
}

const UNKNOWN_TAB =
  "could not tell which site this tab is on, and the person's list blocks " +
  'some sites, so it is not read or touched. Try again shortly, or ' +
  'browser_status to see the tabs.'

/**
 * NOT EVEN A LOOK WHERE THE PERSON SAID NEVER (site-rules.ts). Opening,
 * reading and a page shot ask this; acting asks mustBeAllowedToAct, which
 * refuses a blocked site too. An unreadable list refuses: we do not know
 * where they said no.
 */
async function mustNotBeBlocked(
  ctx: ToolContext,
  url: string | null
): Promise<void> {
  const rules = await siteRulesOf(
    ctx.pool as unknown as Queryable,
    ctx.telegramId
  )
  if (rules === null) throw new Error(UNREADABLE_LIST)
  mustNotBeOn(url, rules)
}

/** The pause between two looks at a new tab's address; tests shorten it. */
let landingStepMs = 400
export function setLandingStepForTests(ms: number): void {
  landingStepMs = ms
}

/**
 * WHERE browser_open REALLY WENT (embedded.ts landing). The address given
 * was judged before the open; a 302 or a link shortener can land on a
 * blocked site, and the tool used to answer with that site's address. Only
 * when the list blocks something: otherwise there is nothing to find and no
 * reason to wait. A blocked landing closes the tab this call opened.
 */
async function mustNotHaveLandedBlocked(
  ctx: ToolContext,
  cdp: string,
  pageId: string,
  asked: string
): Promise<string | null> {
  const rules = await siteRulesOf(
    ctx.pool as unknown as Queryable,
    ctx.telegramId
  )
  if (rules === null) {
    /* Unjudged is not kept: the tab this call opened goes (bee on #3507). */
    await closePage(cdp, pageId).catch(() => {})
    forgetFront(ctx.telegramId, pageId)
    throw new Error(UNREADABLE_LIST)
  }
  if (!rules.some(r => r.rule === 'block')) return null
  const { landed, seen } = await landing(
    () => urlOfTab(cdp, pageId),
    undefined,
    6,
    landingStepMs,
    asked
  )
  const blocked = seen.find(u => ruleFor(u, rules) === 'block')
  if (!blocked) return landed
  await closePage(cdp, pageId).catch(() => {})
  forgetFront(ctx.telegramId, pageId)
  const e = blockedError(blocked)
  e.message +=
    ' The address you opened went there (a redirect), so the tab was closed.'
  throw e
}

/*
 * The whole screen shows whichever tab is in front, and the person may front
 * any of them between our check and the shot. So a desktop shot is refused
 * while ANY open tab is on a blocked site, or while the tabs cannot be read
 * and the list blocks something. A page shot of another tab still works.
 */
async function mustShowNoBlockedTab(
  ctx: ToolContext,
  cdp: string | null | undefined
): Promise<void> {
  const rules = await siteRulesOf(
    ctx.pool as unknown as Queryable,
    ctx.telegramId
  )
  if (rules === null) throw new Error(UNREADABLE_LIST)
  if (!rules.some(r => r.rule === 'block')) return
  const targets = cdp ? await listTargets(cdp).catch(() => null) : null
  if (!targets) throw new Error(UNKNOWN_TAB)
  /* A frame is shown as much as its page is (embedded.ts). */
  const blocked = targets.find(
    t =>
      (t.type === 'page' || t.type === 'iframe') &&
      ruleFor(t.url, rules) === 'block'
  )
  if (blocked) {
    const e = blockedError(blocked.url)
    e.message +=
      ' The whole screen can show any open tab, so it is not shot while ' +
      'that one is open; browser_screenshot without desktop shoots one page.'
    throw e
  }
}

/*
 * THE PERSON'S LIVE BROWSER, STARTED IF IT IS OFF (routes.ts
 * startBrowserAsAgent). Every tool that acts goes through here: the first
 * version put the start in podOf only, and browser_open -- the very first
 * call of any task -- kept its own check and failed in 6 ms (found by the
 * second tri a2a run, 2026-09-22). A probe never starts a browser.
 */
export async function liveSession(ctx: ToolContext) {
  const pool = ctx.pool as unknown as Queryable
  const session = await readSession(pool, ctx.telegramId)
  if (session?.state === 'live' && session.cdpEndpoint) return session
  if (ctx.probe === true) return session
  const { startBrowserAsAgent } = await import('./routes')
  if (!(await startBrowserAsAgent(ctx.telegramId).catch(() => false)))
    return session
  return await readSession(pool, ctx.telegramId)
}

/**
 * A BROWSER THAT IS RUNNING, WHETHER OR NOT THE VISIT IS STILL ON RECORD.
 *
 * `browser_status` is the first tool the agent is told to call -- "запущен ли"
 * in the chat prompt -- and it asked the session row alone. On this platform a
 * pod cannot be stopped, so the idle reaper deletes the row after ten minutes
 * of quiet and the browser goes on running with the person's accounts in it.
 * The row's absence therefore says nothing about the browser, and the tool was
 * reading it as `running: false`.
 *
 * Measured 2026-09-27, on myself: `browser_status` answered `running: false`,
 * I read that as a wedged Chromium and restarted the pod -- while
 * `/api/browser/watch` had it "answering for 16m" and `tri browser` counted
 * eleven live pages on it. The browser was well. The row had died. Cost: one
 * restart of a healthy browser, which is exactly the harm the watch was
 * written to prevent, caused by the one health answer it does not feed.
 *
 * This is the same hole `loginsOfPerson` already went through and out of
 * (pod-tenant.ts), so it goes through the same door: the person's own pod,
 * theirs by the tenant record, and nobody else's. It starts nothing -- a
 * status call must stay a probe -- and it says which of the two it found, so
 * the agent is told the honest thing rather than a cheerful one.
 */
async function podToLookAt(
  ctx: ToolContext
): Promise<{ cdp: string; visitOnRecord: boolean } | null> {
  const q = ctx.pool as unknown as Queryable
  const session = await readSession(q, ctx.telegramId)
  if (session?.state === 'live' && session.cdpEndpoint)
    return { cdp: session.cdpEndpoint, visitOnRecord: true }
  try {
    const { ensurePodTenants, unclaimedPodOf } = await import('./pod-tenant')
    await ensurePodTenants(q)
    const mine = await unclaimedPodOf(q, ctx.telegramId)
    return mine ? { cdp: mine, visitOnRecord: false } : null
  } catch {
    /* No tenant table, no configured pod: then we genuinely cannot say. */
    return null
  }
}

/**
 * WHAT IT OPENED IS WHERE IT ACTS (2026-09-23, the first round over the
 * connected accounts): the agent opened LinkedIn and then read hh.ru,
 * because opening a tab does not make it the one the tools act in -- that is
 * the chosen tab (front-page.ts), and nothing had chosen one.
 *
 * `open` is injected so this can be tested without a pod.
 *
 * It is also where the tabs it opened are counted and the oldest given back
 * (tab-budget.ts): nothing else in the path knows which tabs are ours.
 */
const openedByUs = new Map<string, string[]>()

/** Only for tests: the record of what we opened is process-local. */
export function forgetOpenedTabs(): void {
  openedByUs.clear()
}

export interface TabIo {
  list: (cdp: string) => Promise<{ id: string; url?: string; type?: string }[]>
  close: (cdp: string, id: string) => Promise<void>
  activate?: (cdp: string, id: string) => Promise<void>
}

/**
 * A page the agent has open already, at this very address: it goes back to it
 * as it stands (browser-errand.t27). Never a tab of the person.
 */
async function openAlready(
  telegramId: string,
  cdp: string,
  url: string,
  io: TabIo
): Promise<{ id: string; url?: string } | null> {
  const ours = new Set(openedByUs.get(telegramId) ?? [])
  if (!ours.size || !URL.canParse(url)) return null
  const address = new URL(url).href
  try {
    const tab = (await io.list(cdp)).find(t =>
      goesBack(ours.has(t.id), t.url === address)
    )
    if (!tab) return null
    await io.activate?.(cdp, tab.id)
    return tab
  } catch {
    /* A pod that cannot be asked still gets the open it was asked for. */
    return null
  }
}

/**
 * MAKE ROOM BEFORE OPENING, because a tab too many does not queue -- it kills
 * the browser.
 *
 * The tidy-up below this one counts only the tabs WE opened, from a list that
 * dies with the process, so it cannot see the person's tabs or the ones
 * Chromium restored. The pod's real count is the one that matters against the
 * PID ceiling, and `roomForOne` is that count read from the browser itself.
 *
 * Measured by doing it, 2026-09-27: 14 pages open, this function's absence,
 * one more `browser_open`, and a browser that answered `running: false`
 * seconds later. Failing to list is not a reason to refuse the open -- the
 * pod is then in trouble the health check reports, and a person waiting on a
 * page should not be told no by the tidy-up.
 */
async function makeRoom(
  telegramId: string,
  cdp: string,
  io: TabIo,
  forUrl?: string
): Promise<void> {
  try {
    const { roomForOne, namesOfClosed, whereItWas } = await import(
      './tab-sweep'
    )
    /*
     * A desk's working tab is spared here too (desk-page.ts): without it,
     * `browser_open` at the ceiling could close the X composer a share run
     * is typing in -- the reviewer's note on #3469.
     */
    const { deskTabsHeld } = await import('./desk-page')
    /* Every lane's chosen tab (lanes.ts), not only main's. */
    const chosen = chosenFrontsOf(telegramId)
    const pages = (await io.list(cdp)).map(t => ({
      id: t.id,
      url: t.url ?? '',
      type: t.type ?? 'page',
    }))
    const doomed = roomForOne(
      pages,
      [...chosen, ...deskTabsHeld()],
      undefined,
      forUrl
    )
    for (const d of doomed) {
      await io.close(cdp, d.id).catch(() => {})
      forgetFront(telegramId, d.id)
    }
    if (doomed.length)
      console.log(
        `🧹 [tabs] room for ${forUrl ? whereItWas(forUrl) : 'a tab'}: ` +
          namesOfClosed(doomed)
      )
  } catch {
    /* A pod that cannot be listed still gets the open it was asked for. */
  }
}

export async function openAndChoose(
  telegramId: string,
  cdp: string,
  url: string,
  open: (cdp: string, url: string) => Promise<{ id: string; url?: string }> = (
    c,
    u
  ) => newPage(c, u),
  io: TabIo = { list: listTargets, close: closePage, activate: activatePage }
): Promise<{ id: string; url?: string; back?: boolean }> {
  const already = await openAlready(telegramId, cdp, url, io)
  if (already) {
    rememberFront(telegramId, already.id)
    return { id: already.id, url: already.url, back: true }
  }
  await makeRoom(telegramId, cdp, io, url)
  const page = await open(cdp, url)
  rememberFront(telegramId, page.id)
  const ours = [...(openedByUs.get(telegramId) ?? []), page.id]
  /*
   * A pod that cannot be listed is a pod in trouble; the tab is already open
   * and the caller gets it. The next open tries the tidy-up again.
   */
  try {
    const alive = new Set((await io.list(cdp)).map(t => t.id))
    const { close, keep } = overBudget(ours, alive)
    openedByUs.set(telegramId, keep)
    for (const id of close) {
      await io.close(cdp, id).catch(() => {})
      forgetFront(telegramId, id)
    }
  } catch {
    openedByUs.set(telegramId, ours)
  }
  return page
}

/**
 * THE CALLS BEHIND A LANE'S WINDOW (lanes.ts openInLane) -- the ones the
 * rounds already make for a desk's window (rounds-wiring.ts). Room is made
 * before a window is OPENED, because a window is one more tab against the
 * pod's ceiling, and not before it is merely walked. Not tiled: the person's
 * own window is not ours to move, so a lane's window opens where Chromium
 * puts it.
 */
export function laneWindowDeps(
  telegramId: string,
  endpoint: string,
  io: TabIo = { list: listTargets, close: closePage }
): DeskWindowDeps {
  return {
    open: async url => {
      await makeRoom(telegramId, endpoint, io, url)
      return await openWindow(endpoint, url)
    },
    tile: async () => {},
    goTo: async (id, url) => await goTo(endpoint, id, url),
    alive: async id => !!(await pageUrl(endpoint, id)),
    close: async id => await closeWindow(endpoint, id),
  }
}

/**
 * THE REFUSAL WHEN THERE IS NO VISIT, TRUE FOR A PROBE TOO.
 *
 * A probe never starts a browser (liveSession). But the reaper deletes the
 * visit row after ten quiet minutes while the pod goes on running, so "no
 * browser is running" was false for a probe: on 2026-10-03 browser_status
 * listed nine tabs one second before browser_evaluate, sent as a probe, said
 * there was no browser at all. The probe is told what is true and which door
 * starts a visit.
 */
async function noBrowserError(ctx: ToolContext): Promise<Error> {
  if (ctx.probe === true && (await podToLookAt(ctx))?.visitOnRecord === false)
    return new Error(
      'the browser is running, but no visit is on record, and a probe starts ' +
        'none. Call without _meta.probe to start one (the person is told in ' +
        'Telegram), or list its tabs with browser_status.'
    )
  return new Error(
    'no browser is running for this person. They open one in the mini app, ' +
      'on the Browser tab — it is theirs, signed in as them, and they watch ' +
      'you work in it.'
  )
}

/** What every tool here needs, and the one refusal they all share. */
async function podOf(
  ctx: ToolContext
): Promise<{ cdp: string; targetId: string }> {
  const session = await liveSession(ctx)
  if (!session || session.state !== 'live' || !session.cdpEndpoint) {
    throw await noBrowserError(ctx)
  }
  /*
   * KEEP AN ACTIVELY-USED VISIT ALIVE.
   *
   * The reaper deletes a session row after ten quiet minutes (reaper.ts),
   * and measures "quiet" by `last_seen_at`. Only the viewer WebSocket
   * (render-server.ts) and the start path (routes.ts) touch that column, so
   * an agent working for more than ten minutes with nobody watching had its
   * row reaped MID-TASK: the next action found no row, re-ran the whole cold
   * start -- a new row, the tenant writes, a Telegram announce to the person
   * -- and paid that cost again. Every acting tool reaches a live browser
   * through here, so this is where "the agent is using it" is known. The
   * touch is fire-and-forget: a visit is kept warm, never a round-trip added
   * to the action itself.
   */
  void touchSession(ctx.pool as unknown as Queryable, ctx.telegramId).catch(
    () => {}
  )
  /*
   * A LANE ACTS IN ITS OWN TAB OR NOWHERE (lanes.ts). Falling back to the
   * first page, as main does, would put this lane's click into another
   * chat's page -- the very collision lanes exist to end.
   */
  const lane = laneOf(ctx)
  if (lane !== MAIN_LANE) {
    const listed = await listTargetsForFront(session.cdpEndpoint).catch(
      () => null
    )
    const id = pickLaneFront(listed, chosenLaneFront(ctx.telegramId, lane))
    if (!id)
      throw new Error(
        `lane ${lane} has no page of its own yet, or it was closed: call ` +
          "browser_open first -- in a lane it opens the lane's own window"
      )
    return { cdp: session.cdpEndpoint, targetId: id }
  }
  /* The tab the agent chose with browser_status front, while it is open. */
  const targets = await listTargetsForFront(session.cdpEndpoint).catch(() => [])
  const page =
    pickFront(targets, chosenFront(ctx.telegramId)) ??
    (await frontPage(session.cdpEndpoint))
  return { cdp: session.cdpEndpoint, targetId: page.id }
}

/**
 * The address of the tab the agent acts on, WITHOUT starting a browser
 * (podOf would): asking a question must stay a question. Null when there is
 * no live browser or the tab cannot be read.
 */
async function whereTheAgentIs(ctx: ToolContext): Promise<string | null> {
  const session = await readSession(
    ctx.pool as unknown as Queryable,
    ctx.telegramId
  )
  if (session?.state !== 'live' || !session.cdpEndpoint) return null
  const targets = await listTargetsForFront(session.cdpEndpoint)
  const page =
    pickFront(targets, chosenFront(ctx.telegramId)) ??
    (await frontPage(session.cdpEndpoint))
  return page.url || null
}

const noArgs = { type: 'object', properties: {}, additionalProperties: false }

/*
 * THE WORDS THAT TRAVEL WITH A PICTURE.
 *
 * A screenshot is shown to the person and kept in the tool log; the model
 * that asked for it does not see it (agent/tool-content.ts says why and what
 * it gets instead). So the shot carries its facts in text: every tab, by
 * title and address, and which one is in front. Measured 2026-09-22: asked
 * "take the whole screen and say what is open", the agent was handed 80 KB
 * of base64 and described "the Queen's board with task cards" -- the screen
 * showed a Google sign-in page and five tabs.
 */
/*
 * EYES FOR THE PICTURE.
 *
 * The chat model does not see images (agent/tool-content.ts), so a shot is
 * described by our own vision endpoint (media-vision.ts: Qwen3-VL on the
 * private network) and the description travels as text, `seen`. A person is
 * waiting, so the wait is bounded; no endpoint, a refusal or a timeout gives
 * `seen: null`, and the model is told plainly it cannot see.
 */
/*
 * A PERSON IS WAITING; THE CPU IS NOT IN A HURRY.
 *
 * Measured 2026-09-22 on the one-slot CPU vision service: a screen it had
 * just seen was described in 1-2 s (its prompt cache), a new one was still
 * unfinished at 45 s -- the slot is shared with the media sweep, whose clips
 * send four frames at a time. Raising the deadline would only make the turn
 * slower and still miss.
 *
 * So the turn waits at most SCREEN_VISION_WAIT_MS. Past that the tool says
 * `seenPending` and the description carries on in the background for up to
 * SCREEN_VISION_BG_MS; it lands in a small cache keyed by the image itself,
 * and the next shot of the same screen gets it at once, without asking the
 * service twice.
 */
export const SCREEN_VISION_WAIT_MS = 25_000
export const SCREEN_VISION_BG_MS = 180_000
export const SCREEN_PROMPT =
  'This is a screenshot of a web browser. In 2-3 short sentences say which site and page is shown and any dialog, error or form on screen; quote a few visible words verbatim. If text is too small to read, say so instead of guessing. Write in Russian.'
/** Measured decode on the CPU service can be ~1.5 tok/s: keep it short. */
export const SCREEN_MAX_TOKENS = 120
const SEEN_CACHE_MAX = 64

type SeenEntry =
  | { done: true; text: string | null }
  | { done: false; work: Promise<string | null> }
const seenCache = new Map<string, SeenEntry>()

export function resetSeenCacheForTests(): void {
  seenCache.clear()
}

function remember(key: string, entry: SeenEntry): void {
  seenCache.delete(key)
  seenCache.set(key, entry)
  while (seenCache.size > SEEN_CACHE_MAX) {
    const oldest = seenCache.keys().next().value
    if (oldest === undefined) break
    seenCache.delete(oldest)
  }
}

export interface Seen {
  seen: string | null
  /** The description is still being made; the same screen will have it. */
  seenPending?: true
}

export async function describeShot(
  base64: string,
  waitMs: number = SCREEN_VISION_WAIT_MS
): Promise<Seen> {
  const v = visionConfig()
  if (!v) return { seen: null }
  let small: string
  try {
    small = (await shrinkJpeg(Buffer.from(base64, 'base64'))).toString('base64')
  } catch {
    return { seen: null }
  }
  const key = createHash('sha1').update(small).digest('hex')
  let entry = seenCache.get(key)
  if (entry?.done) return { seen: entry.text }
  if (!entry) {
    const work = askVision(
      v,
      SCREEN_PROMPT,
      [`data:image/jpeg;base64,${small}`],
      SCREEN_VISION_BG_MS,
      SCREEN_MAX_TOKENS,
      'live'
    )
      .catch(() => null)
      .then(text => {
        // A failure is not remembered: the next shot may try again.
        if (text) remember(key, { done: true, text })
        else seenCache.delete(key)
        return text
      })
    entry = { done: false, work }
    remember(key, entry)
  }
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<'late'>(resolve => {
    timer = setTimeout(() => resolve('late'), waitMs)
  })
  const got = await Promise.race([entry.work, late])
  clearTimeout(timer)
  if (got === 'late') return { seen: null, seenPending: true }
  return { seen: got }
}

/* Every open tab by title and address; blocked ones by host only (veilTab). */
async function tabsOf(
  ctx: ToolContext,
  cdp: string,
  frontId?: string
): Promise<
  Array<{ title: string; url: string; front?: true; veiled?: string }>
> {
  const targets = await listTargets(cdp).catch(() => [])
  const rules = await siteRulesOf(
    ctx.pool as unknown as Queryable,
    ctx.telegramId
  )
  return targets
    .filter(t => t.type === 'page')
    .map(t => ({
      ...veilTab({ title: t.title, url: t.url }, rules),
      ...(t.id === frontId ? { front: true as const } : {}),
    }))
}

/**
 * Where the person's two buttons point. Its own server, so a decision never
 * has to cross into the bot to be recorded.
 */
const approvalBase = () =>
  process.env.SELF_PUBLIC_URL || process.env.SELF_URL || 'https://app.t27.ai'

/**
 * How long a single call waits for an answer.
 *
 * Not the ten minutes the approval itself lives: a tool call that hangs for
 * ten minutes is an agent that looks broken. It waits a while, and if nobody
 * has answered it says so and the agent can ask again or do something else --
 * while the SAME question stays open on the person's phone.
 */
const WAIT_CAP_MS = 120_000
const POLL_MS = 2_000

const TOOLS_UNJOURNALED: AgentTool[] = [
  {
    /*
     * The prose was cut on 2026-09-26 to pay for browser_sign_in inside the
     * same pinned budget (provider.test.ts): this was the longest description
     * in the compact kit. Nothing it said was dropped -- the list of
     * irreversible acts became three examples, and the rule stayed.
     */
    name: 'browser_ask_permission',
    description:
      'СПРОСИ РАЗРЕШЕНИЯ на то, что нельзя отменить: отправить, заплатить, ' + // cyrillic-ok
      'удалить, изменить аккаунт. Человек получит две кнопки в Telegram. ' + // cyrillic-ok
      'ОДНИМ предложением и его словами: «отправить письмо Ивану со счётом на ' + // cyrillic-ok
      '12 000». Пока ответа нет — не делай.', // cyrillic-ok
    parameters: {
      type: 'object',
      properties: {
        /* "One sentence" is said once, in the description (compact kit). */
        what: { type: 'string' },
        waitSeconds: {
          type: 'number',
          description:
            'ждать ответа, до 120 с; по умолчанию 0 — pending, ответ следующим вызовом', // cyrillic-ok
        },
      },
      required: ['what'],
      additionalProperties: false,
    },
    async handler(args, ctx) {
      const pool = ctx.pool as unknown as Queryable
      const what = String(args.what || '').trim()
      if (!what) throw new Error('say what exactly will happen')
      /*
       * A YES IS FOR ONE PLACE: the host the agent is on now. No browser or
       * an unreadable tab = null, and that yes opens nothing (fail closed).
       */
      const here = await whereTheAgentIs(ctx).catch(() => null)
      const id = await requestPermission(
        pool,
        ctx.telegramId,
        what,
        undefined,
        placeOf(here) || null
      )

      /*
       * ASKING IS INSTANT; WAITING IS A CHOICE.
       *
       * The first version waited a minute by default, and a tool that blocks
       * for a minute is hostile -- it hung a test that merely enumerates the
       * registry, and it would hang an agent that only meant to ask. Default
       * to not waiting: the question is on the person's phone either way.
       */
      const waitMs = Math.min(
        Math.max(Number(args.waitSeconds) || 0, 0) * 1000,
        WAIT_CAP_MS
      )
      const until = Date.now() + waitMs
      while (Date.now() < until) {
        await new Promise(r => setTimeout(r, POLL_MS))
        const answer = await readApproval(pool, id)
        if (answer && answer.state !== 'pending') {
          /* A yes opens the guarded door for a few minutes; see guard.ts. */
          if (answer.state === 'allowed')
            await markAllowed(pool, ctx.telegramId, answer.actHost)
          return { decision: answer.state, what }
        }
      }
      return {
        decision: 'pending',
        what,
        /* The question is still on their phone; do not act on silence. */
        note:
          'nobody has answered yet. Do NOT do it. Ask again later, or tell ' +
          'the person you are waiting.',
        expiresInSeconds: Math.round(APPROVAL_TTL_MS / 1000),
      }
    },
  },
  {
    /*
     * THE AGENT POINTS AT THE FIELD; THE PERSON TYPES (input-request.ts).
     * Owner, 2026-09-22. The agent never learns the text -- only that it
     * was typed, how long it was, and into what kind of field -- and goes on
     * in the same turn.
     */
    name: 'browser_ask_input',
    description:
      'Нужен человек: секрет вводит САМ (не увидишь), x,y — поле; choice — options; ' + // cyrillic-ok: tool description
      'action — сделать ему (капча). Ждёт 120 с.', // cyrillic-ok
    parameters: {
      type: 'object',
      properties: {
        kind: {
          type: 'string',
          enum: ['password', 'email', 'code', 'text', 'choice', 'action'],
        },
        why: { type: 'string' },
        options: { type: 'array', items: { type: 'string' } },
        x: { type: 'number' },
        y: { type: 'number' },
      },
      required: ['kind', 'why'],
      additionalProperties: false,
    },
    async handler(args, ctx) {
      const a = args as {
        kind?: unknown
        why?: unknown
        options?: unknown
        x?: unknown
        y?: unknown
      }
      const why = String(a.why ?? '')
        .trim()
        .slice(0, 200)
      if (!why) throw new Error('say in one sentence what it is for')
      const kind = asKind(a.kind)
      const options = optionsFor(kind, a.options)
      /* password, email, code, text are typed; choice and action are pressed. */
      const typing = kind !== 'choice' && kind !== 'action'
      const { cdp, targetId } = await podOf(ctx)
      /*
       * Asking scrolls the page and reads which field has focus, and the
       * question names the site to the person: nothing of that on a site
       * they said never to.
       */
      await mustNotBeBlocked(ctx, await urlOfTab(cdp, targetId))
      const session = await readSession(
        ctx.pool as unknown as Queryable,
        ctx.telegramId
      )
      /*
       * The cursor goes into the field when the agent may click there: not
       * while the person drives, not on a guarded page without a yes. If it
       * may not, the person taps the field themselves -- the sheet says so.
       */
      let pointed = false
      if (
        typing &&
        typeof a.x === 'number' &&
        typeof a.y === 'number' &&
        !personHasTheWheel(session, Date.now())
      ) {
        try {
          await mustBeAllowedToAct(ctx, cdp, targetId)
          /*
           * The press that puts the cursor in the field is a press like any
           * other: inside a payment frame it needs the same yes (#3507).
           */
          await mustBeAllowedInFrame(ctx, cdp, targetId, { x: a.x, y: a.y })
          await clickAt(cdp, targetId, a.x, a.y)
          pointed = true
        } catch {
          /* asked anyway; the person points */
        }
      }
      /* What is asked about goes to the middle of the screen (person-type.ts). */
      await evaluateOn(
        cdp,
        targetId,
        centerProbe(
          typeof a.x === 'number' ? a.x : undefined,
          typeof a.y === 'number' ? a.y : undefined
        )
      ).catch(() => false)
      const focus = await cdpTypeIo
        .focus(cdp)
        .catch(() => ({ host: '', field: 'none', label: '' }))
      const request = askForInput(ctx.telegramId, {
        id: randomUUID(),
        kind,
        why,
        host: focus.host,
        label: typing ? focus.label : '',
        options,
      })
      await askForInputInTelegram(ctx.telegramId, kind, why, focus.host).catch(
        () => {}
      )
      const answer = await waitForAnswer(
        ctx.telegramId,
        request.id,
        ctx.probe === true ? 0 : WAIT_CAP_MS
      )
      if (answer?.chosen) {
        const option = answer.chosen.option
        return {
          answered: true,
          chosen: option,
          note:
            kind !== 'action'
              ? 'the person chose this. Do exactly that, then continue.'
              : option === 'done'
                ? 'the person says it is done. Look (browser_screenshot) and continue.'
                : 'the person cannot do it now. Stop this step and tell them what else could work.',
        }
      }
      const typed = answer?.typed
      if (typed) {
        return {
          typed: true,
          chars: typed.chars,
          field: typed.field,
          enter: typed.enter,
          note:
            'the person typed it into their browser. You did not see it and must not ask for it. ' +
            'Continue: browser_screenshot to see the next step.',
        }
      }
      return {
        typed: false,
        answered: false,
        pointed,
        field: focus.field,
        note: typing
          ? 'not typed yet; the field is waiting on their screen. Tell them in one line what to enter ' +
            'and where, then check later with browser_screenshot. Never ask for it in the chat.'
          : 'no answer yet; the buttons are on their screen and in Telegram. Tell them in one line ' +
            'what you are waiting for, then ask again later.',
      }
    },
  },
  {
    name: 'browser_status',
    description:
      'Браузер и вкладки (id). front=id — вперёд (вход Google — своя вкладка); ' + // cyrillic-ok: tool description
      'shape — счётчики всех вкладок, ничего не трогая.', // cyrillic-ok
    parameters: {
      type: 'object',
      properties: { front: { type: 'string' }, shape: { type: 'boolean' } },
      additionalProperties: false,
    },
    async handler(args, ctx) {
      const found = await podToLookAt(ctx)
      if (!found) {
        return {
          running: false,
          hint: 'call browser_open: it starts the browser itself, and the person is told',
        }
      }
      /*
       * THE TAB TO WORK IN, BROUGHT TO THE FRONT. Every other tool acts on the
       * front page; a sign-in pop-up (Google's account chooser for X, 2026-09-22)
       * opened behind another tab, and the agent could neither name it nor
       * reach it. Showing a tab changes nothing on any page.
       */
      const front = (args as { front?: unknown }).front
      if (typeof front === 'string' && front) {
        await activatePage(found.cdp, front).catch(() => {})
        /* Activating does not reorder /json/list: remember the choice. */
        rememberLaneFront(ctx.telegramId, laneOf(ctx), front)
      }
      const targets = await listTargets(found.cdp).catch(() => [])
      const pages = targets.filter(t => t.type === 'page')
      const rules = await siteRulesOf(
        ctx.pool as unknown as Queryable,
        ctx.telegramId
      )
      /*
       * Every tab read where it lies (tab-shape.ts): counts only, nothing
       * fronted, and no visit started -- this door is podToLookAt.
       */
      const shapes =
        (args as { shape?: unknown }).shape === true
          ? new Map(
              (
                await shapeOfTabs(
                  found.cdp,
                  pages.map(t => ({ id: t.id, url: t.url ?? '' })),
                  { evaluate: evaluateOn },
                  undefined,
                  rules
                )
              ).map(s => [s.id, s] as const)
            )
          : null
      return {
        running: true,
        /* No endpoints, no tokens: an agent needs neither to use the tools. */
        pages: pages.map(t => {
          const shape = shapes?.get(t.id)
          return {
            id: t.id,
            /* A blocked tab is named by host only (site-rules.ts veilTab). */
            ...veilTab({ title: t.title, url: t.url }, rules),
            /* Where the tools act now (front-page.ts). */
            ...(t.id === chosenLaneFront(ctx.telegramId, laneOf(ctx))
              ? { actingHere: true as const }
              : {}),
            ...(shape
              ? {
                  shape: {
                    unread: shape.unread,
                    nodes: shape.nodes,
                    text: shape.text,
                    draft: shape.draft,
                    stale: shape.stale,
                    anomalies: shape.anomalies,
                  },
                }
              : {}),
          }
        }),
        watchedByThePerson: found.visitOnRecord,
        /*
         * The browser outlived the visit. Said out loud, because it changes
         * what the agent should do: the pages are real and workable, but the
         * person is not looking at the screen, so anything that needs their
         * eyes or their hands waits for browser_open to bring them back.
         */
        ...(found.visitOnRecord
          ? {}
          : {
              note:
                'the browser is running but the visit record is gone (the idle ' +
                'reaper deletes it; the pod cannot be stopped). Its pages and ' +
                'logins are real. Nobody is watching the screen right now: for ' +
                'anything that needs the person, call browser_open first.',
            }),
      }
    },
  },
  {
    /*
     * WHICH NETWORKS THE CLONE HOLDS (#2962). Read from the browser's own
     * cookies on the browser socket: no page opens, the wheel is not touched,
     * so it runs even while the person drives. Values and cookie names never
     * leave logins.ts -- only networks and states.
     */
    name: 'browser_logins',
    description:
      "Which of the person's networks their browser is signed into (X, LinkedIn, TikTok, " +
      'Instagram, YouTube, Google, GitHub, VK...): signed_in / refused (site asked to sign in again) / expired / signed_out / unknown. ' +
      'Opens no page. Call it before "connect my networks" and after each sign-in.',
    parameters: { type: 'object', properties: {}, additionalProperties: false },
    async handler(_args, ctx) {
      const networks = await loginsOfPerson(
        ctx.pool as unknown as Queryable,
        ctx.telegramId
      )
      if (!networks) {
        return {
          reachable: false,
          hint: 'no endpoint to ask: no live session and no pod of yours; browser_open starts one',
        }
      }
      return {
        /*
         * `reachable`, NOT `running` -- the same word #3152 put on the tabs
         * route, for the same reason. The cookie read lands on the BROWSER
         * socket, which answers while every renderer is wedged, so a true here
         * says the process answered and says nothing about whether a page can
         * act. `tri browser` (or /api/browser/tabs) is what asks a page.
         */
        reachable: true,
        networks,
        signedIn: networks
          .filter(n => n.state === 'signed_in')
          .map(n => n.name),
        /*
         * SIGN IN AGAIN, ONE STEP AWAY (login-use.ts). A login the site
         * refused comes with its own door, so the next call is browser_open
         * on it and the person types -- not a search for the sign-in link.
         */
        ...(networks.some(n => n.state === 'refused')
          ? {
              signInAgain: networks
                .filter(n => n.state === 'refused')
                .map(n => ({
                  name: n.name,
                  refusedAt: n.refusedAt,
                  door: DOORS[n.id] ?? null,
                })),
            }
          : {}),
        note: LOGINS_NOTE,
      }
    },
  },
  {
    /*
     * THE PERSON'S OWN SITE LIST (site-rules.ts). Not in the compact kit:
     * it is asked for when the person says "never open my bank", not on
     * every turn, and the guard enforces the list whether or not this tool
     * is ever called.
     */
    name: 'browser_sites',
    description:
      "The person's own site list: 'ask' = acting there needs their fresh yes, " +
      "'block' = never open, read or act there. action list reads it; action add " +
      '(site, rule) when the person asks in chat. Only tightens: unblocking is theirs.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['list', 'add'] },
        site: { type: 'string', description: 'bank.com or yandex.ru/mail' },
        rule: { type: 'string', enum: ['ask', 'block'] },
      },
      required: ['action'],
      additionalProperties: false,
    },
    async handler(args, ctx) {
      const q = ctx.pool as unknown as Queryable
      if (args.action === 'add') {
        const r = await setSiteRule(
          q,
          ctx.telegramId,
          args.site,
          args.rule,
          'agent'
        )
        if (!r.ok) throw new Error(r.error)
        return { site: r.site, rule: r.rule, was: r.was }
      }
      const rules = await siteRulesOf(q, ctx.telegramId)
      if (rules === null) throw new Error(UNREADABLE_LIST)
      return {
        sites: rules.map(r => ({ site: r.site, rule: r.rule, by: r.by })),
      }
    },
  },
  {
    /*
     * THE SIGN-IN PLAYBOOK, ASKED FOR RATHER THAN REMEMBERED.
     *
     * Measured 2026-09-24..26: five attempts to sign the owner into Upwork,
     * ~110 s each, none of which became a login, because every attempt started
     * from nothing -- `LOGINS_NOTE` said "follow the sign-in playbook" and no
     * playbook existed. This tool IS it: the door, the order, the two rules
     * that must not bend, and what earlier presses on this very site taught us
     * (browser_recipes). It opens nothing and presses nothing, so it is cheap
     * to call first, and the second sign-in to a site is the fast one.
     *
     * WHY THE DESCRIPTION IS THIS SHORT. The compact kit's budget is pinned by
     * a test (provider.test.ts), with the rule that a new tool earns its place
     * out of prose and not out of the ceiling. The plan this returns carries
     * its own steps and rules, so the description only has to say when to ask
     * for it.
     */
    name: 'browser_sign_in',
    description:
      'Sign-in plan for ONE network (x, linkedin, instagram, google, tiktok, vk, github, ' +
      'reddit, hh): the sign-in page, the step order, what earlier presses learned. Call it ' +
      'FIRST; opens nothing. Every secret the person types.',
    parameters: {
      type: 'object',
      properties: {
        network: { type: 'string', description: 'network id or name' },
      },
      required: ['network'],
      additionalProperties: false,
    },
    async handler(args, ctx) {
      const q = ctx.pool as unknown as Queryable
      const asked = String(args.network ?? '')
      const plan = await playbookFor(
        q,
        asked,
        await loginsOfPerson(q, ctx.telegramId)
      )
      if (!plan) {
        return {
          ok: false,
          why: `no network called "${asked}" is known here`,
          known: NETWORKS.map(n => n.id),
        }
      }
      if (plan.state === 'refused') {
        return {
          ok: true,
          ...plan,
          note: 'the browser holds a login cookie, but the site sent a desk to its sign-in page with it: sign in again through the door; the person types.',
        }
      }
      if (plan.state === 'signed_in') {
        return {
          ok: true,
          ...plan,
          note: 'already signed in: do nothing, and say so. A second sign-in can log the first one out.',
        }
      }
      return { ok: true, ...plan }
    },
  },
  {
    name: 'browser_open',
    description:
      'Открыть адрес в браузере человека, в новой вкладке. Человек видит это ' + // cyrillic-ok
      'на экране. Возвращает заголовок и адрес открытой страницы.', // cyrillic-ok
    parameters: {
      type: 'object',
      properties: { url: { type: 'string', description: 'полный адрес' } }, // cyrillic-ok
      required: ['url'],
      additionalProperties: false,
    },
    async handler(args, ctx) {
      /* The web only: never the browser's settings, extensions or vault. */
      if (!agentMayOpen(String(args.url))) {
        throw new Error(
          'only http(s) addresses and about:blank can be opened. The ' +
            "browser's own pages -- settings, extensions, the password " +
            "manager -- are the person's to open, not an agent's."
        )
      }
      await mustNotBeBlocked(ctx, String(args.url))
      const session = await liveSession(ctx)
      if (!session?.cdpEndpoint || session.state !== 'live') {
        throw await noBrowserError(ctx)
      }
      /* Main opens a tab, as ever; any other lane walks its own window. */
      const lane = laneOf(ctx)
      const page: { id: string; url?: string; back?: boolean } =
        lane === MAIN_LANE
          ? await openAndChoose(
              ctx.telegramId,
              session.cdpEndpoint,
              String(args.url)
            )
          : await openInLane(
              ctx.telegramId,
              lane,
              session.cdpEndpoint,
              String(args.url),
              endpoint => laneWindowDeps(ctx.telegramId, endpoint)
            )
      if (ctx.errand) noteErrandTab(ctx.errand, session.cdpEndpoint, page.id)
      const landed = await mustNotHaveLandedBlocked(
        ctx,
        session.cdpEndpoint,
        page.id,
        String(args.url)
      )
      return {
        opened: landed || page.url || String(args.url),
        id: page.id,
        ...(page.back
          ? {
              note:
                'this page was open already: you are back in its tab, as it ' +
                'was left. For a fresh copy run location.reload() there.',
            }
          : {}),
      }
    },
  },
  {
    name: 'browser_read',
    description:
      'Прочитать видимый текст страницы, на которой сейчас браузер. ' + // cyrillic-ok
      'links, buttons, fields — что нажать.', // cyrillic-ok
    parameters: {
      type: 'object',
      properties: {
        maxChars: { type: 'number', description: 'сколько символов вернуть' }, // cyrillic-ok
      },
      additionalProperties: false,
    },
    async handler(args, ctx) {
      const { cdp, targetId } = await podOf(ctx)
      await mustNotBeBlocked(ctx, await urlOfTab(cdp, targetId))
      const limit = Math.min(Number(args.maxChars) || 8000, 40_000)
      /* One look for both, so the list is of the very page the text is of. */
      const seen = await evaluateOn(
        cdp,
        targetId,
        `(() => {
           const main = document.querySelector('main, article') || document.body
           return { title: document.title, url: location.href,
                    text: (main.innerText || '').slice(0, ${limit}),
                    press: (() => { try { return ${PRESS_PROBE} } catch { return null } })() }
         })()`
      )
      if (!seen || typeof seen !== 'object') return seen
      const { press, ...page } = seen as Record<string, unknown>
      return { ...page, ...pressListOf(press) }
    },
  },
  {
    name: 'browser_screenshot',
    description:
      'Снимок страницы, JPEG base64: когда текста мало. desktop — весь экран ' + // cyrillic-ok
      'человека, не для клика.', // cyrillic-ok
    parameters: {
      type: 'object',
      properties: {
        desktop: { type: 'boolean' },
      },
      additionalProperties: false,
    },
    async handler(args, ctx) {
      /*
       * The whole screen comes from the pod itself (screen.ts desktopShot):
       * what the person's video carries, browser chrome and dialogs
       * included. Its coordinates are the screen's, not the page's, which
       * is why the description says not to click by them.
       */
      if ((args as { desktop?: unknown }).desktop === true) {
        const session = await readSession(
          ctx.pool as unknown as Queryable,
          ctx.telegramId
        )
        if (!session || session.state !== 'live' || !session.endpoint) {
          await podOf(ctx) /* throws the same sentence as every other tool */
        }
        await mustShowNoBlockedTab(ctx, session!.cdpEndpoint)
        const base64 = await desktopShot(
          session!.endpoint!,
          session!.adminToken
        )
        return {
          format: 'jpeg',
          base64,
          tabs: session!.cdpEndpoint
            ? await tabsOf(ctx, session!.cdpEndpoint)
            : [],
          ...(await describeShot(base64)),
        }
      }
      const { cdp, targetId } = await podOf(ctx)
      await mustNotBeBlocked(ctx, await urlOfTab(cdp, targetId))
      await mustNotEmbedBlocked(ctx, cdp, targetId)
      /* A dark SPA shot before it rendered reads as "black screen" (paint-wait.ts). */
      const paint = await waitForPaint(() =>
        evaluateOn(cdp, targetId, PAINT_PROBE)
      )
      const base64 = await screenshot(cdp, targetId)
      return {
        format: 'jpeg',
        base64,
        tabs: await tabsOf(ctx, cdp, targetId),
        ...(paint.painted ? {} : { painted: false, note: NOT_PAINTED_NOTE }),
        ...(await describeShot(base64)),
      }
    },
  },
  {
    name: 'browser_click',
    description:
      'Настоящий клик. text — надпись кнопки («Google», «Сохранить»): найду и нажму; ' + // cyrillic-ok
      'иначе x,y со снимка.', // cyrillic-ok
    parameters: {
      type: 'object',
      properties: {
        text: { type: 'string' },
        x: { type: 'number' },
        y: { type: 'number' },
      },
      additionalProperties: false,
    },
    async handler(args, ctx) {
      const a = args as { text?: unknown; x?: unknown; y?: unknown }
      const { cdp, targetId } = await podOf(ctx)
      await mustBeAllowedToAct(ctx, cdp, targetId)
      /* By what it says (find-target.ts): no coordinates guessed from a picture. */
      if (typeof a.text === 'string' && a.text.trim()) {
        const pool = ctx.pool as unknown as Queryable
        const where = await pageUrl(cdp, targetId)
        let found = foundOf(
          await evaluateOn(cdp, targetId, findProbe(a.text)).catch(() => null)
        )
        /*
         * WHAT WORKED HERE LAST TIME (recipes.ts). Sites rename their
         * buttons -- X's "Sign in with Google" became "Continue with
         * Google" overnight -- and the agent already knows the new words
         * from its own earlier press.
         */
        let learned: string | null = null
        if (!found) {
          learned = await learnedLabel(pool, where, a.text)
          if (worthTrying(a.text, learned))
            found = foundOf(
              await evaluateOn(cdp, targetId, findProbe(learned!)).catch(
                () => null
              )
            )
        }
        if (!found) {
          const there = hintOf(
            pressListOf(
              await evaluateOn(cdp, targetId, PRESS_PROBE).catch(() => null)
            )
          )
          throw new Error(
            `nothing visible on the page says "${a.text.trim().slice(0, 60)}"` +
              (learned
                ? ` (nor "${learned.slice(0, 40)}", which worked here before)`
                : '') +
              // The words of the page stand last: the journal is cut before them.
              `. Take browser_screenshot and click by x,y, or ask the person (browser_ask_input kind=action).${there}`
          )
        }
        await mustBeAllowedInFrame(ctx, cdp, targetId, {
          x: found.x,
          y: found.y,
        })
        await clickAt(cdp, targetId, found.x, found.y)
        /* The press that worked is the lesson; never blocks the answer. */
        void rememberPress(pool, {
          url: where,
          want: a.text,
          label: found.label,
          how: found.how,
        })
        return {
          clicked: { x: found.x, y: found.y },
          found: found.label,
          how: found.how,
          ...(learned && found.label === learned ? { learned: true } : {}),
        }
      }
      if (typeof a.x !== 'number' || typeof a.y !== 'number') {
        throw new Error('give text (the button label) or x and y')
      }
      await mustBeAllowedInFrame(ctx, cdp, targetId, { x: a.x, y: a.y })
      await clickAt(cdp, targetId, a.x, a.y)
      return { clicked: { x: a.x, y: a.y } }
    },
  },
  {
    name: 'browser_type',
    description:
      'Набрать текст там, где сейчас курсор. НИКОГДА не набирай пароли: ' + // cyrillic-ok
      'человек вводит их сам, глядя в экран, и они не проходят ни через тебя, ' + // cyrillic-ok
      'ни через нас.', // cyrillic-ok
    parameters: {
      type: 'object',
      properties: { text: { type: 'string' } },
      required: ['text'],
      additionalProperties: false,
    },
    async handler(args, ctx) {
      const { cdp, targetId } = await podOf(ctx)
      await mustBeAllowedToAct(ctx, cdp, targetId)
      await mustBeAllowedInFrame(ctx, cdp, targetId, 'focus')
      await typeText(cdp, targetId, String(args.text))
      return { typed: String(args.text).length }
    },
  },
  {
    name: 'browser_evaluate',
    description:
      'Выполнить JavaScript на странице и получить значение. Для того, что ' + // cyrillic-ok
      'неудобно читать текстом: собрать список ссылок, достать поле формы.', // cyrillic-ok
    parameters: {
      type: 'object',
      properties: { code: { type: 'string', description: 'выражение' } }, // cyrillic-ok
      required: ['code'],
      additionalProperties: false,
    },
    async handler(args, ctx) {
      const { cdp, targetId } = await podOf(ctx)
      /* Code on a page can do anything a click can, so it is gated too. */
      await mustBeAllowedToAct(ctx, cdp, targetId)
      return { value: await evaluateOn(cdp, targetId, String(args.code)) }
    },
  },
  {
    name: 'browser_close_tab',
    description:
      'Закрыть вкладку в браузере человека. Сам браузер остаётся открытым.', // cyrillic-ok
    parameters: {
      type: 'object',
      properties: { id: { type: 'string' } },
      required: ['id'],
      additionalProperties: false,
    },
    async handler(args, ctx) {
      /*
       * Without an id it used to answer {closed: "undefined"} and close
       * nothing (2026-09-22): a success that did not happen. The id comes
       * from browser_status.
       */
      if (typeof args.id !== 'string' || !args.id.trim())
        throw new Error('id is required: take it from browser_status pages')
      /*
       * THE SAME DOOR AS browser_status AND browser_focus_tab (podToLookAt).
       * Measured 2026-10-04 on the owner's Blogger agent: status listed a
       * LinkedIn compose tab, and two closes on its id answered "no browser
       * is running" -- this asked the visit row alone, which the reaper had
       * deleted. The draft stayed open. Closing starts no visit, so a probe
       * may close too, as it may focus.
       */
      const found = await podToLookAt(ctx)
      if (!found) throw new Error('no browser is running')
      const id = String(args.id)
      /* An unknown id closes nothing and must not answer {closed}. */
      const pages = await listTargets(found.cdp)
      if (!pages.some(t => t.id === id))
        throw new Error(
          'no tab with that id: call browser_status again, it may have closed'
        )
      await closePage(found.cdp, id)
      forgetFront(ctx.telegramId, id)
      return { closed: id }
    },
  },
  {
    /*
     * LIST, ASK, APPLY (tab-tidy.ts). Listing and asking start no visit;
     * closing happens only after the person's yes, and only to the tabs the
     * question named. Not in the compact kit (COMPACT_HIDDEN).
     */
    name: 'browser_tidy',
    description:
      'Лишние вкладки: без аргументов — список; ask — карточка человеку (ждёт сутки); ' + // cyrillic-ok: tool description
      'apply=id вопроса — закрыть после «Разрешить».', // cyrillic-ok
    parameters: {
      type: 'object',
      properties: {
        ask: { type: 'boolean' },
        ids: { type: 'array', items: { type: 'string' } },
        apply: { type: 'string' },
      },
      additionalProperties: false,
    },
    async handler(args, ctx) {
      const a = args as { ask?: unknown; ids?: unknown; apply?: unknown }
      const q = ctx.pool as unknown as Queryable
      const found = await podToLookAt(ctx)
      if (!found) return { running: false }
      if (typeof a.apply === 'string' && a.apply) {
        const answer = await readApproval(q, a.apply)
        if (!answer || answer.telegramId !== ctx.telegramId)
          throw new Error('no such question: take the id from browser_tidy ask')
        if (answer.state !== 'allowed')
          return { applied: false, decision: answer.state }
        const session = await readSession(q, ctx.telegramId)
        if (personHasTheWheel(session, Date.now())) throw new Error(WHEEL_TAKEN)
        /* Listed BEFORE the claim: a pod that does not answer must not spend the yes. */
        const now = (await listTargets(found.cdp)).filter(
          t => t.type === 'page'
        )
        const asked = await claimTidyAsk(q, a.apply, ctx.telegramId)
        if (!asked) return { applied: false, note: 'already applied' }
        const { close, skipped } = planClose(asked, now)
        const closed: string[] = []
        for (const t of close) {
          try {
            await closePage(found.cdp, t.id)
            forgetFront(ctx.telegramId, t.id)
            closed.push(t.id)
          } catch (e) {
            skipped.push({
              id: t.id,
              why: `close failed: ${String(e).slice(0, 80)}`,
            })
          }
        }
        return { applied: true, closed, skipped }
      }
      const pages = (await listTargets(found.cdp))
        .filter(t => t.type === 'page')
        .map(t => ({ id: t.id, url: t.url ?? '' }))
      const named = Array.isArray(a.ids) ? a.ids.map(String) : []
      const tabs = tidyCandidates(pages, named)
      /*
       * The agent sees a blocked tab by host only (site-rules.ts veilTab);
       * the question stores and the card shows the real address, because
       * apply compares it and the card is the person's own phone.
       */
      const rules = await siteRulesOf(q, ctx.telegramId)
      const shown = tabs.map(t => veilTab(t, rules))
      /* A card already on his phone is the answer to "ask" too: one at a time. */
      const open = await openTidyAsk(q, ctx.telegramId)
      if (open)
        return {
          tabs: shown,
          asked: false,
          open,
          note:
            open.state === 'allowed'
              ? 'he already allowed it: call apply with this id'
              : 'a question is already waiting for him; no second card',
        }
      if (a.ask !== true || !tabs.length) return { tabs: shown, asked: false }
      const id = await requestPermission(
        q,
        ctx.telegramId,
        tidyQuestion(tabs),
        TIDY_TTL_MS
      )
      await rememberTidyAsk(q, id, ctx.telegramId, tabs)
      return {
        tabs: shown,
        asked: true,
        question: id,
        note: 'nothing closes until the person allows it; then call apply with this id',
      }
    },
  },
  {
    name: 'browser_focus_tab',
    /*
     * GOING BACK TO A TAB THAT IS ALREADY OPEN.
     *
     * The tool that was missing, and the gap cost a sign-in. Measured
     * 2026-09-27: half-way through Habr's one-time-code screen I needed the
     * tab I had been working in, and the only way back was `browser_open` with
     * its URL -- which makes a SECOND tab of that site. The pod was at the cap,
     * so room had to come from somewhere, and the tab it came from was the
     * token-bearing page I was signing in on. Two fixes, and this is the one
     * that removes the reason to reach for the wrong tool: the pages come with
     * ids from `browser_status`, so going back should cost an id, not a new tab.
     */
    // One sentence: the compact kit pays for every word (provider.test.ts).
    description:
      'Вернуться к открытой вкладке по id из browser_status: ничего не открывает и не закрывает.', // cyrillic-ok
    parameters: {
      type: 'object',
      properties: { id: { type: 'string' } },
      required: ['id'],
      additionalProperties: false,
    },
    async handler(args, ctx) {
      if (typeof args.id !== 'string' || !args.id.trim())
        throw new Error('id is required: take it from browser_status pages')
      const found = await podToLookAt(ctx)
      if (!found) throw new Error('no browser is running')
      const id = String(args.id)
      /*
       * The id has to be one of this browser's pages. Asked because activating
       * an unknown id answers cheerfully and focuses nothing, and the next tool
       * would then act on whatever WAS in front -- somebody else's page.
       */
      const pages = await listTargets(found.cdp)
      const page = pages.find(t => t.id === id)
      if (!page)
        throw new Error(
          'no tab with that id: call browser_status again, it may have closed'
        )
      await activatePage(found.cdp, id)
      rememberLaneFront(ctx.telegramId, laneOf(ctx), id)
      /*
       * The id came from browser_status, which names a blocked tab by host
       * only; answering with page.url would hand the path straight back
       * (found by the bee on #3487).
       */
      const rules = await siteRulesOf(
        ctx.pool as unknown as Queryable,
        ctx.telegramId
      )
      const { url } = veilTab({ url: page.url ?? '' }, rules)
      return { focused: id, url }
    },
  },
]

/*
 * Every call is written to the person's journal (journal.ts): which tool,
 * where, what came back, how long. In the background and never fatal -- a
 * journal that cannot be written must not turn a working click into an
 * error. Typed text and evaluated code are kept by length only.
 */
/*
 * ONE FRAME PER STEP, FOR THE FILM SENT AFTER THE TURN (film.ts).
 *
 * A look already carries its picture; any other step gets the whole screen
 * from the pod a moment later, once the page has reacted. Stamped with the
 * step's start so frames stay in step order. Never throws, never waited on:
 * a missing frame costs one picture, not the step.
 */
export const FRAME_SETTLE_MS = 700

/* The word drawn on a step's frame, in the person's language. */
const FRAME_LABEL: Record<string, string> = {
  browser_open: 'открыл', // cyrillic-ok: drawn on the film
  browser_click: 'нажал', // cyrillic-ok
  browser_type: 'напечатал', // cyrillic-ok
  browser_evaluate: 'выполнил код', // cyrillic-ok
  browser_close_tab: 'закрыл вкладку', // cyrillic-ok
  browser_focus_tab: 'вернулся к вкладке', // cyrillic-ok
  browser_screenshot: 'посмотрел', // cyrillic-ok
}

async function filmStep(
  ctx: ToolContext,
  tool: string,
  at: number,
  result: unknown,
  args: unknown
): Promise<void> {
  const label = FRAME_LABEL[tool]
  try {
    const own = (result ?? {}) as { base64?: unknown }
    if (typeof own.base64 === 'string' && own.base64) {
      addFrame(ctx.telegramId, { at, tool, jpeg: own.base64, label })
      return
    }
    await new Promise(r => setTimeout(r, FRAME_SETTLE_MS))
    const session = await readSession(
      ctx.pool as unknown as Queryable,
      ctx.telegramId
    )
    if (!session || session.state !== 'live') return
    /*
     * A click is filmed as the PAGE (CDP), not the desktop: the page's
     * pixels are the click's coordinates, so the ring marks the very spot.
     */
    const clicked = (
      (result ?? {}) as { clicked?: { x?: unknown; y?: unknown } }
    ).clicked
    const a = (clicked ?? args ?? {}) as { x?: unknown; y?: unknown }
    if (
      tool === 'browser_click' &&
      session.cdpEndpoint &&
      typeof a.x === 'number' &&
      typeof a.y === 'number'
    ) {
      /* A lane's click happened in the lane's tab, not in the first page. */
      const laneTab =
        laneOf(ctx) === MAIN_LANE
          ? null
          : chosenLaneFront(ctx.telegramId, laneOf(ctx))
      const pageId = laneTab ?? (await frontPage(session.cdpEndpoint)).id
      const jpeg = await screenshot(session.cdpEndpoint, pageId)
      addFrame(ctx.telegramId, {
        at,
        tool,
        jpeg,
        label,
        mark: { x: a.x, y: a.y },
      })
      return
    }
    if (!session.endpoint) return
    const jpeg = await desktopShot(session.endpoint, session.adminToken)
    addFrame(ctx.telegramId, { at, tool, jpeg, label })
  } catch {
    /* a frame is a picture, not a duty */
  }
}

/*
 * BETWEEN STEPS, THE SCREEN KEEPS BEING FILMED (film.ts TICK_MS).
 *
 * A frame per step shows where the agent went, not how the page moved in
 * between -- a spinner, a page loading, a dialog that came and went. While
 * the agent works, a whole-screen frame is taken every two seconds; it stops
 * by itself once no step has come for TICK_IDLE_MS. One ticker per person.
 */
/*
 * THE PERSON'S OWN DRIVING IS NOT FILMED. The ticker runs for TICK_IDLE_MS
 * after the agent's last step; a person who takes the wheel inside that
 * window -- to sign in, to open their mail -- was filmed every two seconds
 * and the frames went into the agent's report. ChatGPT agent takes no
 * screenshots while the person controls the browser; neither does this. The
 * ticker stops: the agent stands still under the person's hands, and its next
 * step starts a new one.
 */
export function tickMayFilm(
  session: Pick<
    BrowserSession,
    'state' | 'endpoint' | 'personWheelUntilMs'
  > | null,
  nowMs: number
): 'film' | 'skip' | 'stop' {
  if (personHasTheWheel(session, nowMs)) return 'stop'
  if (!session || session.state !== 'live' || !session.endpoint) return 'skip'
  return 'film'
}

const tickers = new Map<
  string,
  { last: number; timer: ReturnType<typeof setInterval> }
>()

/*
 * A tick that was in flight when its ticker idled out can resolve after a
 * new step has started a NEW ticker for the same person; deleting by id
 * alone would orphan that one (its timer running, unreachable). Only the
 * ticker that is stopping leaves the map.
 */
function stopTicker(
  id: string,
  state: { timer: ReturnType<typeof setInterval> }
): void {
  clearInterval(state.timer)
  if (tickers.get(id) === state) tickers.delete(id)
}

function keepTicking(ctx: ToolContext): void {
  const id = ctx.telegramId
  const now = Date.now()
  const running = tickers.get(id)
  if (running) {
    running.last = now
    return
  }
  const state = {
    last: now,
    timer: undefined as unknown as ReturnType<typeof setInterval>,
  }
  let busy = false
  state.timer = setInterval(() => {
    if (Date.now() - state.last > TICK_IDLE_MS) {
      stopTicker(id, state)
      return
    }
    if (busy) return
    busy = true
    void (async () => {
      try {
        const session = await readSession(ctx.pool as unknown as Queryable, id)
        const may = tickMayFilm(session, Date.now())
        if (may === 'stop') stopTicker(id, state)
        if (may !== 'film' || !session?.endpoint) return
        const jpeg = await desktopShot(session.endpoint, session.adminToken)
        addFrame(id, { at: Date.now(), tool: 'tick', jpeg })
      } catch {
        /* a missed tick is a missed picture */
      } finally {
        busy = false
      }
    })()
  }, TICK_MS)
  /* Never what keeps the process alive. */
  ;(state.timer as { unref?: () => void }).unref?.()
  tickers.set(id, state)
}

export function stopTickersForTests(): void {
  for (const t of tickers.values()) clearInterval(t.timer)
  tickers.clear()
}

/*
 * AN AGENT OVER /mcp HAS NO "END OF TURN" (owner, 2026-09-22: "and for
 * outside agents too"). Its steps count as one piece of work until it has
 * been quiet for EXTERNAL_QUIET_MS; then the same report and film a chat turn
 * gets are sent. Steps keep the window open; each new one pushes it back.
 */
export const EXTERNAL_QUIET_MS = 120_000
const external = new Map<
  string,
  { since: number; timer: ReturnType<typeof setTimeout> }
>()

export function noteExternalStep(ctx: ToolContext): void {
  const id = ctx.telegramId
  const open = external.get(id)
  if (open) clearTimeout(open.timer)
  const since = open?.since ?? Date.now() - 1000
  const timer = setTimeout(() => {
    external.delete(id)
    void import('./after-turn')
      .then(m =>
        m.reportAfterTurn(ctx.pool as unknown as Queryable, id, {
          since,
          task: 'Работа агента через подключение (MCP) — без вашего запроса в чате', // cyrillic-ok: user-facing
          answer: '',
          settle: false,
        })
      )
      .catch(() => {})
  }, EXTERNAL_QUIET_MS)
  ;(timer as { unref?: () => void }).unref?.()
  external.set(id, { since, timer })
}

export function stopExternalReportsForTests(): void {
  for (const e of external.values()) clearTimeout(e.timer)
  external.clear()
}

function journaled(tool: AgentTool): AgentTool {
  return {
    ...tool,
    async handler(args, ctx) {
      const t0 = Date.now()
      const write = (outcome: { result?: unknown; error?: unknown }) =>
        void recordStep(
          ctx.pool as unknown as Queryable,
          ctx.telegramId,
          stepOf(
            tool.name,
            (args ?? {}) as Record<string, unknown>,
            outcome,
            Date.now() - t0
          ),
          { probe: ctx.probe === true, lane: ctx.lane }
        )
      try {
        const result = await tool.handler(args, ctx)
        write({ result })
        if (ctx.probe !== true && FILMED_TOOLS.has(tool.name))
          void filmStep(ctx, tool.name, t0, result, args)
        if (ctx.probe !== true) {
          keepTicking(ctx)
          /* No chat turn = an agent over /mcp: report once it goes quiet. */
          if (!ctx.turn) noteExternalStep(ctx)
        }
        return result
      } catch (error) {
        write({ error })
        throw error
      }
    },
  }
}

/*
 * THE PERSON HOLDS THE WHEEL: tools that act on the page stand still.
 * Reading (status, read, screenshot) and asking permission go on -- the agent
 * may watch and ask, not click or type under the person's hands
 * (sessions.ts personHasTheWheel). The refusal is journaled like any other.
 */
export const ACTING_TOOLS: ReadonlySet<string> = new Set([
  'browser_open',
  'browser_click',
  'browser_type',
  'browser_evaluate',
  'browser_close_tab',
])

export const WHEEL_TAKEN =
  'the person has taken the wheel and is driving the browser themselves. Do not act in it now: ' +
  'tell them what you were about to do and wait until they hand the wheel back ("Hand back" in the app).'

function respectsTheWheel(tool: AgentTool): AgentTool {
  if (!ACTING_TOOLS.has(tool.name)) return tool
  return {
    ...tool,
    async handler(args, ctx) {
      const session = await readSession(
        ctx.pool as unknown as Queryable,
        ctx.telegramId
      )
      if (personHasTheWheel(session, Date.now())) throw new Error(WHEEL_TAKEN)
      return tool.handler(args, ctx)
    },
  }
}

/*
 * A LANE IS HELD WHILE IT WORKS (lanes.ts): every tool call in it keeps it,
 * and a lane let go while the cap filled up is refused, not squeezed in. Inside
 * the wheel, so the person driving stops every lane before any lane is touched.
 */
function inItsLane(tool: AgentTool): AgentTool {
  return {
    ...tool,
    async handler(args, ctx) {
      const lane = laneOf(ctx)
      if (lane !== MAIN_LANE) {
        const claim = claimLane(ctx.telegramId, lane)
        if (!claim.ok) throw new Error(claim.error)
      }
      return tool.handler(args, ctx)
    },
  }
}

export const BROWSER_TOOLS: AgentTool[] = TOOLS_UNJOURNALED.map(inItsLane)
  .map(respectsTheWheel)
  .map(journaled)

/**
 * The message with the two buttons.
 *
 * Imported lazily so this module stays testable without a bot token: the
 * tests exercise the decision, not Telegram, and a top-level import would
 * drag the sender into every one of them.
 */
/* The person's Telegram: a button that opens the typing sheet in the app. */
/** The Telegram words for each kind of ask. Pure. */
export function askText(kind: string, why: string, host: string): string {
  const where = host ? ` (${host})` : ''
  if (kind === 'choice') {
    return (
      `🤔 Агенту нужно ваше решение${where}:\n\n«${why}»\n\n` + // cyrillic-ok: user-facing
      'Выберите в приложении — агент продолжит сам.' // cyrillic-ok: user-facing
    )
  }
  if (kind === 'action') {
    return (
      `🙋 Агенту нужно, чтобы вы сделали это сами${where}:\n\n«${why}»\n\n` + // cyrillic-ok: user-facing
      'Сделайте и нажмите «Готово» в приложении.' // cyrillic-ok: user-facing
    )
  }
  const what =
    kind === 'password'
      ? 'пароль' // cyrillic-ok: user-facing
      : kind === 'code'
        ? 'код' // cyrillic-ok: user-facing
        : kind === 'email'
          ? 'почту' // cyrillic-ok: user-facing
          : 'текст' // cyrillic-ok: user-facing
  return (
    `🔑 Агенту нужен ваш ${what}${host ? ` для ${host}` : ''}.\n\n` + // cyrillic-ok: user-facing
    `«${why}»\n\n` +
    'Введите его сами — агент его не увидит и продолжит, как только вы введёте.' // cyrillic-ok: user-facing
  )
}

async function askForInputInTelegram(
  telegramId: string,
  kind: string,
  why: string,
  host: string
): Promise<void> {
  const { sendToTelegram } = await import('../auth/telegram-sender')
  const { openBrowserButton, BROWSER_TAB_URL } = await import('./announce')
  const pressed = kind === 'choice' || kind === 'action'
  await sendToTelegram(
    telegramId,
    askText(kind, why, host),
    {
      inline_keyboard: [
        [
          pressed
            ? openBrowserButton('👆 Ответить', BROWSER_TAB_URL) // cyrillic-ok: button label
            : openBrowserButton('⌨ Ввести', `${BROWSER_TAB_URL}?type=1`), // cyrillic-ok: button label
        ],
      ],
    },
    // The Navigator's tab, when the person has one (bot-event-tabs.t27).
    { event: 'browser' }
  )
}

/**
 * Ask the person one yes/no question about something that cannot be undone:
 * a row in browser_approvals, the card in the app (/api/browser/decide) and
 * two buttons in Telegram. Returns the question's id; read the answer with
 * readApproval. Shared by browser_ask_permission and anything else that must
 * not act without a yes -- the blog-share cron (agent/blog-share.ts).
 */
export async function requestPermission(
  pool: Queryable,
  telegramId: string,
  what: string,
  /** A desk that waits a day passes a day; a click keeps the ten minutes. */
  ttlMs?: number,
  /**
   * The page host a yes lets the agent act on (browser_ask_permission only).
   * Left out, the yes answers this question and opens no guarded page.
   */
  actHost?: string | null
): Promise<string> {
  await ensureApprovals(pool)
  const { id, allowToken, denyToken } = await askFor(pool, {
    telegramId,
    what,
    ttlMs,
    actHost,
    newId: newApprovalToken,
    newToken: newApprovalToken, // secret-guard-ok: a generator, not a value
  })
  await askThePerson(telegramId, what, allowToken, denyToken)
  return id
}

/**
 * THE ANSWER IS A TAP INSIDE TELEGRAM, NOT A LINK OUT OF IT.
 *
 * These were `url` buttons until 2026-09-24. A url button leaves Telegram for
 * the phone's default browser, which holds no session of ours -- so on the
 * owner's phone the permission simply did not work, twice, and he said so in
 * those words. The rule was already written down in announce.ts two files
 * away and this flow never got it: "a web_app button, NEVER a url one".
 *
 * Here it is neither: a `web_app` button would open a page, and there is no
 * page to open -- the answer is one bit. `callback_data` keeps the whole act
 * inside the chat, and Telegram itself says who pressed.
 *
 * The token rides in the data (`bap:<token>`, 36 of the 64 bytes allowed),
 * and it is the authorisation exactly as it was in the link. The bot holds
 * nothing between the question and the press.
 */
export const APPROVAL_TAP = 'bap:'

async function askThePerson(
  telegramId: string,
  what: string,
  allowToken: string,
  denyToken: string
): Promise<void> {
  const { sendToTelegram } = await import('../auth/telegram-sender')
  await sendToTelegram(
    telegramId,
    'Агент просит разрешения в вашем браузере:\n\n' + // cyrillic-ok: user-facing
      `«${what}»\n\n` +
      'Это действие нельзя отменить. Решать вам.', // cyrillic-ok: user-facing
    {
      inline_keyboard: [
        [
          {
            text: '✅ Разрешить', // cyrillic-ok: button label
            callback_data: `${APPROVAL_TAP}${allowToken}`,
          },
          {
            text: '✋ Отклонить', // cyrillic-ok: button label
            callback_data: `${APPROVAL_TAP}${denyToken}`,
          },
        ],
      ],
    },
    // The Navigator's tab, when the person has one (bot-event-tabs.t27).
    { event: 'browser' }
  )
}
