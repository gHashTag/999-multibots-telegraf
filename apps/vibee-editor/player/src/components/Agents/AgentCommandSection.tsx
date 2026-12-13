import { AGENT_MARKET_ROSTER } from '../../../../packages/vibee-atoms/src/agent-marketplace'
import { useLanguage, type Language } from '@/hooks/useLanguage'
import './AgentCommand.css'

const LOGOS: Record<string, string> = {
  hermes: '/logos/hermes.png',
  'deepseek-harness': '/logos/deepseek.svg',
}

const EYEBROW = 'T27 · AGENTS'

/**
 * THE AGENT TEAM, REDUCED TO TWO CIRCLES.
 *
 * No catalogue, prices, promises or calls: the public page shows only the
 * roster logos. The package code stays in AGENT_PACKAGES / PackageCards for
 * when the paid flow returns.
 */
export function AgentCommandSection() {
  const { lang } = useLanguage()
  const l: Language = lang === 'ru' ? 'ru' : 'en'

  return (
    <section className="agent-command" aria-label="Agent team">
      <p className="agent-command__eyebrow">{EYEBROW}</p>
      <div className="agent-command__grid">
        {AGENT_MARKET_ROSTER.map(agent => (
          <div className="agent-orb" key={agent.id}>
            <span className="agent-orb__logo">
              <img
                src={LOGOS[agent.id] ?? '/logos/deepseek.svg'}
                alt=""
                aria-hidden="true"
                draggable={false}
              />
            </span>
            <span className="agent-orb__name">{agent.name[l]}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

export default AgentCommandSection
