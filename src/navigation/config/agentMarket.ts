/**
 * THE TWO PUBLIC ROSTER ENTRIES THE BOT MAY OFFER.
 *
 * The package `apps/vibee-editor/packages/vibee-atoms/src/agent-marketplace.ts`
 * owns the roster; the bot cannot import it because it builds from `src/`
 * alone. This copy is intentionally small and is checked against the package
 * by `src/__tests__/navigation/agentMarketRoster.test.ts`, so a rename or a
 * changed id fails instead of producing a button that lands on the wrong
 * screen.
 */
export interface AgentMarketEntry {
  id: string
  name: { en: string; ru: string }
}

export const AGENT_MARKET_ROSTER: readonly AgentMarketEntry[] = [
  {
    id: 'hermes',
    name: { en: 'Hermes', ru: 'Hermes' },
  },
  {
    id: 'deepseek-harness',
    name: { en: 'DeepSeek Harness', ru: 'DeepSeek Harness' },
  },
]
