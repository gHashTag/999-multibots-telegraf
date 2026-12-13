import { Link } from 'react-router-dom'
import { AGENT_MARKET_ROSTER } from '../../../../packages/vibee-atoms/src/agent-marketplace'
import { useLanguage, type Language } from '@/hooks/useLanguage'
import './AgentCommand.css'

const LOGOS: Record<string, string> = {
  hermes: '/avatars/hermes.svg',
  'deepseek-harness': '/avatars/deepseek-harness.svg',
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
      <p className="agent-command__hint">
        {l === 'ru' ? 'Выбери агента' : 'Choose an agent'}
      </p>
      <div className="agent-command__grid">
        {AGENT_MARKET_ROSTER.map(agent => (
          <Link
            className="agent-orb"
            key={agent.id}
            to={`/agents/${agent.id}`}
            aria-label={
              l === 'ru'
                ? `Выбрать агента: ${agent.name[l]}`
                : `Choose agent: ${agent.name[l]}`
            }
          >
            <span className="agent-orb__logo">
              <img
                src={LOGOS[agent.id] ?? '/logos/deepseek.svg'}
                alt=""
                aria-hidden="true"
                draggable={false}
              />
            </span>
            <span className="agent-orb__name">{agent.name[l]}</span>
            <span className="agent-orb__status">
              {agent.status === 'live' ? 'READY' : 'SOON'}
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
}

export default AgentCommandSection
