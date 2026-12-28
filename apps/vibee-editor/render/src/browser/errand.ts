/**
 * THE TABS OF ONE ERRAND (browser-errand.t27). A run of agents sends the app's
 * agent into the owner's browser step after step; every step opened its pages
 * beside those of the step before. Here the tabs one errand opened are kept by
 * its name, across its steps, and when a step ends only the newest stays.
 *
 * Only tabs the agent opened are ever here. In memory on purpose: after a
 * restart the tabs of an old errand are left to the sweep (tab-sweep.ts).
 */
import {
  APPROVAL_WORD,
  ERRANDS_KEPT,
  EVIDENCE_WORD,
} from '../spec/browser-errand.gen'
import { tabCloses } from '../spec/browser-errand.logic'
import { closePage, listTargets } from './cdp'
import { chosenFrontsOf, forgetFront } from './front-page'

export interface ErrandIo {
  list: (cdp: string) => Promise<{ id: string }[]>
  close: (cdp: string, id: string) => Promise<void>
}

const errands = new Map<string, { cdp: string; tabs: string[] }>()

/** The errand's name: the person and the talk its steps share. */
export const errandOf = (telegramId: string, talk: string): string =>
  `${telegramId}:${talk}`

/** This tab is the one the errand works in now, opened or gone back to. */
export function noteErrandTab(errand: string, cdp: string, id: string): void {
  const had = errands.get(errand)
  const before = had && had.cdp === cdp ? had.tabs : []
  errands.delete(errand)
  errands.set(errand, { cdp, tabs: [...before.filter(t => t !== id), id] })
  for (const oldest of errands.keys()) {
    if (errands.size <= ERRANDS_KEPT) break
    errands.delete(oldest)
  }
}

// t27-plumbing: finds the spec's word in a text; what follows from it is asksAgain
export const showsEvidence = (answer: string): boolean =>
  answer.toUpperCase().includes(EVIDENCE_WORD)
// t27-plumbing: finds the spec's word in a text; what follows from it is tabCloses
export const waitsForYes = (answer: string): boolean =>
  answer.includes(APPROVAL_WORD)

/** The step is over: what it opened and no longer needs is closed. */
export async function endErrandStep(
  telegramId: string,
  errand: string,
  step: { answer: string; brokeOff: boolean },
  io: ErrandIo = { list: listTargets, close: closePage }
): Promise<number> {
  const had = errands.get(errand)
  if (!had) return 0
  const open = new Set((await io.list(had.cdp)).map(t => t.id))
  const tabs = had.tabs.filter(id => open.has(id))
  // The tab this errand works in is chosen too, and is the newest: age 0.
  const chosen = new Set(chosenFrontsOf(telegramId))
  const stay: string[] = []
  for (const [i, id] of tabs.entries()) {
    const age = tabs.length - 1 - i
    if (
      !tabCloses(age, chosen.has(id), waitsForYes(step.answer), step.brokeOff)
    ) {
      stay.push(id)
      continue
    }
    await io.close(had.cdp, id).catch(() => {})
    forgetFront(telegramId, id)
  }
  had.tabs = stay
  return tabs.length - stay.length
}
