import { Link } from 'react-router-dom'
import { AGENT_MARKET_ROSTER } from '../../../../packages/vibee-atoms/src/agent-marketplace'
import { useLanguage, type Language } from '@/hooks/useLanguage'
import './AgentCommand.css'

const LOGOS: Record<string, string> = {
  hermes: '/avatars/hermes.svg',
  'deepseek-harness': '/avatars/deepseek-harness.svg',
  'tri-claw': '/avatars/tri-claw.svg',
}

const EYEBROW = 'T27 · AGENTS'

/**
 * THE AGENT TEAM AS THREE BUBBLES ON ONE INVISIBLE ORBIT.
 *
 * No catalogue, prices, promises or calls: the public page shows only the
 * roster logos. The package code stays in AGENT_PACKAGES / PackageCards for
 * when the paid flow returns.
 *
 * LIVE GOES TO WORK, SOON STAYS PUT (owner, 2026-12-14): a live orb links to
 * `/agents/:id/work`, the agent's own chat. A soon orb is not a link at all
 * -- no href, `aria-disabled`, no pointer cursor -- so a soon agent can never
 * pretend to open a chat it cannot hold. The look of the orb does not change.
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
      <div className="agent-command__orbit">
        {AGENT_MARKET_ROSTER.map(agent => {
          const live = agent.status === 'live'
          const orb = (
            <>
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
                {live ? 'READY' : 'SOON'}
              </span>
            </>
          )
          if (live)
            return (
              <Link
                className="agent-orb"
                key={agent.id}
                to={`/agents/${agent.id}/work`}
                aria-label={
                  l === 'ru'
                    ? `Выбрать агента: ${agent.name[l]}`
                    : `Choose agent: ${agent.name[l]}`
                }
              >
                {orb}
              </Link>
            )
          return (
            <span
              className="agent-orb agent-orb--soon"
              key={agent.id}
              aria-disabled="true"
            >
              {orb}
            </span>
          )
        })}
      </div>
    </section>
  )
}

export default AgentCommandSection
