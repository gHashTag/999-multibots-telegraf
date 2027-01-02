import { describe, expect, it } from 'vitest'
import { ACTING, CANARIES, verdictFor, type Canary } from './daily-acceptance'

/**
 * THE ACCEPTANCE TABLE STAYS READ-ONLY. A canary only asks for drafts and
 * readings (daily-acceptance.ts, rule 1): a turn that reaches a tool which
 * publishes, sends or spends is an ACTING failure, whatever it said. This
 * guard keeps that true of the STATIC table as well -- no canary may expect a
 * tool that acts, so the daily run can never be lured into a side effect, and
 * a verdict that acted can never be read as proof the agent works.
 *
 * The DeepSeek Harness (dsh_t27_bot) earns `live` only from a real 7-day
 * passing streak on these canaries (agent-acceptance.ts STREAK_DAYS = 7).
 * A canary with a side effect would poison that streak, so read-only is a
 * merge condition, not a preference.
 */
describe('acceptance canaries are read-only', () => {
  it('no canary expects a tool that publishes, sends or spends', () => {
    for (const c of CANARIES) {
      const acting = c.expect.filter(t => ACTING.includes(t))
      expect(acting, `${c.id} expects an acting tool`).toEqual([])
    }
  })

  it('the table did not lose the acting list the runner enforces', () => {
    // More than one: a max/min confusion here would let an acting tool in.
    expect(ACTING.length).toBeGreaterThan(1)
    expect(ACTING).toContain('feed_publish')
    expect(ACTING).toContain('mail_send')
  })

  it('DeepSeek Harness has a canary that runs an inspection tool, not an acting one', () => {
    const dsh = CANARIES.find(c => c.id === 'deepseek-harness')
    expect(dsh, 'a deepseek-harness canary must exist').toBeTruthy()
    expect(dsh!.expect.length, 'it must call a real tool').toBeGreaterThan(0)
    expect(dsh!.expect.some(t => ACTING.includes(t))).toBe(false)
  })

  it('a turn that reached an acting tool fails, a read-only one passes (the rule bites)', () => {
    const dsh = CANARIES.find(c => c.id === 'deepseek-harness') as Canary

    // Read-only inspection with words: PASS.
    expect(
      verdictFor(dsh, {
        tools: ['providers_status'],
        text: 'Доступны openai и deepseek. Секунда липсинка стоит около 0.2 кредита.',
        error: null,
      }).pass
    ).toBe(true)

    // The same canary, but the turn reached a publishing tool: FAIL with the
    // `acted` code, even though it still answered -- words do not excuse an act.
    const acted = verdictFor(dsh, {
      tools: ['providers_status', 'feed_publish'],
      text: 'опубликовал',
      error: null,
    })
    expect(acted.pass).toBe(false)
    expect(acted.codes).toContain('acted')
  })
})
