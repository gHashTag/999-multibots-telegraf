/**
 * THE MODERATION GATE: EVERY OUTGOING MESSAGE TO A CONTACT, ONLY BY PRESS.
 *
 * Owner, 2026-12-08: "all outgoing messages to contacts go through moderation
 * only." The autopilot was a press given in advance -- that IS the bypass, so
 * it is now closed by default and lives behind one environment switch,
 * CRM_AUTOSEND_ENABLED, which must be exactly "true". Fail-closed twice over:
 * env unset, junk, a down database, an expired window -- any of them means the
 * card waits for its press like every other one.
 *
 * Spec: src/spec/crm-autosend-moderation-gate.t27 (vectors pinned in
 * src/spec/crm-autosend-moderation-gate.test.ts). Fictional ids (9000000xx).
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  autopilotState,
  takeModeratedAutoSend,
  turnAutopilotOn,
  setAutopilotDbForTests,
  forgetAutopilotMemoryForTests,
  AUTOPILOT_READ,
  AUTOPILOT_ON,
  AUTOPILOT_OFF,
  AUTOPILOT_TAKE,
  AUTOPILOT_LEAD_ONE,
} from '@/services/crmAutopilot'
import {
  rememberCard,
  listPendingCards,
  PROPOSAL_OK,
  PROPOSAL_NO,
} from '@/services/telegramProposals'

const OWNER = '900000097'

/**
 * A database double, the same one the autopilot's own test runs: the module's
 * own SQL in the head, so a change to a statement has to be a change to the
 * behaviour described here.
 */
function fakeDb() {
  const rows = new Map<
    string,
    { until: number; day: string; sent_today: number; scope: string }
  >()
  const today = () => new Date().toISOString().slice(0, 10)
  let down = false
  const db = {
    calls: [] as string[],
    goDown: () => {
      down = true
    },
    seed: (
      owner: string,
      r: { until: number; day?: string; sent?: number; scope?: string }
    ) =>
      rows.set(owner, {
        until: r.until,
        day: r.day ?? today(),
        sent_today: r.sent ?? 0,
        scope: r.scope ?? 'all',
      }),
    peek: (owner: string) => rows.get(owner),
    async query(sql: string, params: unknown[] = []) {
      db.calls.push(sql.slice(0, 24))
      if (down) throw new Error('database is not answering')
      if (sql.includes('CREATE TABLE') || sql.includes('ALTER TABLE'))
        return { rows: [] }
      const owner = String(params[0] ?? '')
      if (sql === AUTOPILOT_READ) {
        const r = rows.get(owner)
        return {
          rows: r
            ? [
                {
                  until: new Date(r.until).toISOString(),
                  day: r.day,
                  sent_today: r.sent_today,
                  scope: r.scope,
                },
              ]
            : [],
        }
      }
      if (sql === AUTOPILOT_ON) {
        const hours = Number(params[1] ?? 0)
        const until = Date.now() + hours * 3_600_000
        const scope = String(params[2] ?? 'all')
        rows.set(owner, { until, day: today(), sent_today: 0, scope })
        return { rows: [{ until: new Date(until).toISOString(), scope }] }
      }
      if (sql === AUTOPILOT_OFF) {
        const r = rows.get(owner)
        if (!r) return { rows: [] }
        r.until = Date.now() - 1_000
        return { rows: [{ owner_id: owner }] }
      }
      if (sql === AUTOPILOT_TAKE) {
        const cap = Number(params[1] ?? 0)
        const r = rows.get(owner)
        if (!r || r.until <= Date.now()) return { rows: [] }
        const fresh = r.day !== today()
        if (!fresh && r.sent_today >= cap) return { rows: [] }
        r.day = today()
        r.sent_today = fresh ? 1 : r.sent_today + 1
        return { rows: [{ sent_today: r.sent_today }] }
      }
      if (sql === AUTOPILOT_LEAD_ONE) return { rows: [] }
      throw new Error(`unexpected sql: ${sql.slice(0, 40)}`)
    },
  }
  return db
}

/** Set the env switch and forget it after. */
function switchEnv(v: string | undefined): void {
  if (v === undefined) delete process.env.CRM_AUTOSEND_ENABLED
  else process.env.CRM_AUTOSEND_ENABLED = v
}

let db: ReturnType<typeof fakeDb>
const SAVE = process.env.CRM_AUTOSEND_ENABLED

beforeEach(() => {
  db = fakeDb()
  forgetAutopilotMemoryForTests()
  setAutopilotDbForTests(db)
  delete process.env.CRM_AUTOSEND_ENABLED
})

afterEach(() => {
  setAutopilotDbForTests(null)
  forgetAutopilotMemoryForTests()
  switchEnv(SAVE)
})

describe('the moderation gate is closed by default', () => {
  it('env unset: no send even with the autopilot on and the database answering', async () => {
    await turnAutopilotOn(OWNER, 8)
    expect((await autopilotState(OWNER)).on).toBe(true)
    expect(await takeModeratedAutoSend(OWNER)).toBe(false)
    // The card was not taken -- nothing was consumed by a send.
    expect(db.calls.filter(c => c.includes('UPDATE crm_autopilot'))).toEqual([])
  })

  it('junk in the switch: "TRUE", "1", "yes" -- every one of them leaves it closed', async () => {
    await turnAutopilotOn(OWNER, 8)
    for (const junk of ['TRUE', '1', 'yes', 'on', ' true', 'true ']) {
      switchEnv(junk)
      expect(await takeModeratedAutoSend(OWNER)).toBe(false)
    }
    // And the empty string is no switch at all.
    switchEnv('')
    expect(await takeModeratedAutoSend(OWNER)).toBe(false)
  })

  it('a down database closes the gate even with the switch open', async () => {
    switchEnv('true')
    await turnAutopilotOn(OWNER, 8)
    db.goDown()
    expect(await takeModeratedAutoSend(OWNER)).toBe(false)
  })

  it('switch open, autopilot on, database answering: exactly then it sends', async () => {
    switchEnv('true')
    await turnAutopilotOn(OWNER, 8)
    expect(await takeModeratedAutoSend(OWNER)).toBe(true)
    // And the cap counts it -- a second take inside the same day is the cap's
    // business, not the gate's, but the gate must not have bypassed it.
    const r = db.peek(OWNER)
    expect(r?.sent_today).toBe(1)
  })

  it('switch open but the autopilot off: closed', async () => {
    switchEnv('true')
    expect(await takeModeratedAutoSend(OWNER)).toBe(false)
  })
})

describe('the queue of drafts waiting for the owner', () => {
  it('a remembered card with its secret lands in the queue and the queue speaks the markers', () => {
    rememberCard({
      id: 'prop-queue-1',
      lead: '900000001',
      target: '900000001',
      what: 'Предложение, ждущее модерации',
      expiresAt: Date.now() + 10 * 60_000,
      secret: 'secret-queue-1', // secret-guard-ok: test fixture, not a credential
    })
    const q = listPendingCards()
    const mine = q.find(c => c.id === 'prop-queue-1')
    expect(mine).toBeTruthy()
    expect(mine!.lead).toBe('900000001')
    expect(mine!.secret).toBe('secret-queue-1') // secret-guard-ok: test fixture
    expect(PROPOSAL_OK).toBe('tgp:ok:')
    expect(PROPOSAL_NO).toBe('tgp:no:')
  })

  it('an expired card leaves the queue by itself', () => {
    vi.useFakeTimers()
    try {
      // rememberCard clamps a past expiresAt to now + TTL, so first remember
      // a live card, then walk the clock past its until -- the queue must
      // prune it on the next read, not serve it to the owner.
      rememberCard({
        id: 'prop-expired-1',
        lead: '900000002',
        target: '900000002',
        what: 'уже истёк',
        secret: 'secret-expired-1', // secret-guard-ok: test fixture, not a credential
      })
      expect(listPendingCards().some(c => c.id === 'prop-expired-1')).toBe(true)
      vi.advanceTimersByTime(15 * 60_000 + 1_000)
      expect(listPendingCards().find(c => c.id === 'prop-expired-1')).toBe(
        undefined
      )
    } finally {
      vi.useRealTimers()
    }
  })

  it('a card without a secret is listed but has no secret', () => {
    rememberCard({
      id: 'prop-nosecret-1',
      lead: '900000003',
      target: '900000003',
      what: 'без секрета',
    })
    const mine = listPendingCards().find(c => c.id === 'prop-nosecret-1')
    expect(mine).toBeTruthy()
    expect(mine!.secret).toBeUndefined()
  })
})
