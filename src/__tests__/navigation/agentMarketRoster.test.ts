import { describe, expect, it } from 'vitest'
import { AGENT_MARKET_ROSTER as BOT_ROSTER } from '@/navigation/config/agentMarket'
import { AGENT_MARKET_ROSTER as APP_ROSTER } from '../../../apps/vibee-editor/packages/vibee-atoms/src/agent-marketplace'

/**
 * The bot cannot import the market package (separate build root), so it carries
 * a small copy. This is the guard that keeps the copy from drifting: if the
 * public roster changes these two ids or names, the bot menu must change with
 * it rather than keep pointing at a stale label.
 */
describe('bot agent roster = public roster', () => {
  it('has the same ids and names for the two work screens', () => {
    const expected = APP_ROSTER.filter(
      agent => agent.id === 'hermes' || agent.id === 'deepseek-harness'
    )
    expect(BOT_ROSTER.map(agent => agent.id)).toEqual(
      expected.map(agent => agent.id)
    )
    for (const [i, agent] of expected.entries()) {
      expect(BOT_ROSTER[i]).toEqual({
        id: agent.id,
        name: { en: agent.name.en, ru: agent.name.ru },
      })
    }
  })
})
