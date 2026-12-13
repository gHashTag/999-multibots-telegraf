import { Link } from 'react-router-dom'
import {
  AGENT_MARKET_ROSTER,
  type MarketplaceAgentListing,
} from '../../../../packages/vibee-atoms/src/agent-marketplace'
import { SHOW_PACKAGES } from '../../../../packages/vibee-atoms/src/agent-packages'
import { useLanguage, type Language } from '@/hooks/useLanguage'
import {
  useAgentAcceptance,
  type AcceptanceVerdict,
} from '@/hooks/useAgentAcceptance'
import { useAgentAvatars } from '@/hooks/useAgentAvatars'
import { reportWelcomeStep } from '@/lib/traffic'
import { AgentFace } from '@/components/Chat/AgentFace'
import { VerdictLine } from '@/components/Agents/VerdictLine'
import { CheckedTools } from '@/components/Agents/CheckedTools'
import { PackageCards } from '@/components/Agents/PackageCards'
import './AgentCommand.css'

const copy = {
  en: {
    eyebrow: 'T27 · AGENT TEAM',
    title: 'The agent team',
    intro:
      'Hermes handles the conversation. DeepSeek Harness runs the tools, checks and tests. Hire an outcome, not a chat.',
    skills: 'Skills',
    whatItDoes: 'What it does',
    proof: 'What proves the work',
    source: 'Source',
    live: 'Working now',
    soon: 'Soon',
    pending: 'Confirmation appears after the first run.',
    talk: 'Talk to the agent',
    statusNote:
      'Status updates after the check. Without a current verdict the card says “Soon”.',
  },
  ru: {
    eyebrow: 'T27 · КОМАНДА АГЕНТОВ',
    title: 'Команда агентов',
    intro:
      'Hermes ведёт диалог. DeepSeek Harness запускает инструменты, проверки и тесты. Нанимайте результат, а не чат.',
    skills: 'Навыки',
    whatItDoes: 'Что делает',
    proof: 'Чем подтверждается работа',
    source: 'Источник',
    live: 'Работает сейчас',
    soon: 'Скоро',
    pending: 'Подтверждение появится после первого запуска.',
    talk: 'Написать агенту',
    statusNote:
      'Статус обновляется после проверки. Без свежего подтверждения карточка говорит «Скоро».',
  },
} as const

function CommandCard({
  agent,
  index,
  lang,
  text,
  verdict,
  faceUrl,
}: {
  agent: MarketplaceAgentListing
  index: number
  lang: Language
  text: (typeof copy)['en'] | (typeof copy)['ru']
  verdict: AcceptanceVerdict | undefined
  faceUrl?: string
}) {
  const proven = agent.status === 'live' && Boolean(verdict)
  return (
    <article
      className={`agent-card agent-card--${agent.status} command-card`}
      key={agent.id}
      aria-label={agent.name[lang]}
    >
      <div className="agent-card__head">
        <span className="agent-card__number">
          {String(index + 1).padStart(2, '0')}
        </span>
        <AgentFace
          className="agent-card__icon"
          icon={agent.icon}
          url={faceUrl}
        />
        <span className="agent-card__status">
          <i /> {proven ? text.live : text.soon}
        </span>
      </div>

      <h2>{agent.name[lang]}</h2>
      <p className="agent-card__role">{agent.role[lang]}</p>
      <p className="agent-card__promise">{agent.promise[lang]}</p>

      <div className="agent-card__section">
        <h3>{text.skills}</h3>
        <ul className="agent-card__chips">
          {agent.skills.map(skill => (
            <li key={skill.en}>{skill[lang]}</li>
          ))}
        </ul>
      </div>

      <div className="agent-card__section">
        <h3>{text.whatItDoes}</h3>
        <ul className="agent-card__evidence">
          {agent.evidence.map(item => (
            <li key={item.en}>{item[lang]}</li>
          ))}
        </ul>
      </div>

      {proven ? (
        <>
          <VerdictLine
            className="agent-card__checked"
            verdict={verdict!}
            lang={lang}
            withStreak
          />
          <CheckedTools
            className="agent-card__calls"
            verdict={verdict!}
            lang={lang}
          />
        </>
      ) : (
        <p className="command-card__pending">{text.pending}</p>
      )}

      {agent.proof ? (
        <p className="command-card__source">
          {text.source}: {agent.proof.summary[lang]}
        </p>
      ) : null}

      <Link
        className="agent-card__cta"
        to={`/agents/${agent.id}/work`}
        aria-label={`${text.talk}: ${agent.name[lang]}`}
        onClick={() => void reportWelcomeStep('agent_talk', agent.id)}
      >
        {text.talk} <span aria-hidden="true">→</span>
      </Link>
    </article>
  )
}

export function AgentCommandSection() {
  const { lang } = useLanguage()
  const l: Language = lang === 'ru' ? 'ru' : 'en'
  const text = copy[l]
  const verdicts = useAgentAcceptance()
  const faces = useAgentAvatars()

  return (
    <section className="agent-command" aria-labelledby="agent-command-title">
      <header className="agent-command__head">
        <p className="agent-command__eyebrow">{text.eyebrow}</p>
        <h2 id="agent-command-title">{text.title}</h2>
        <p>{text.intro}</p>
      </header>

      <div className="agent-command__grid">
        {AGENT_MARKET_ROSTER.map((agent, index) => (
          <CommandCard
            key={agent.id}
            agent={agent}
            index={index}
            lang={l}
            text={text}
            verdict={verdicts?.[agent.id]}
            faceUrl={faces[agent.id]}
          />
        ))}
      </div>

      {SHOW_PACKAGES ? (
        <div className="agent-command__packages">
          <PackageCards lang={lang} />
        </div>
      ) : null}

      <p className="agent-command__note">{text.statusNote}</p>
    </section>
  )
}

export default AgentCommandSection
