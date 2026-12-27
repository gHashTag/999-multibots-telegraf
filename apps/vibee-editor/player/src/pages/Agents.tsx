import { Link } from 'react-router-dom'
import { MARKETPLACE_AGENTS } from '../../../packages/vibee-atoms/src/agent-marketplace'
import { Header } from '@/components/Header'
import { useLanguage, type Language } from '@/hooks/useLanguage'
import { useIsKeeper } from '@/hooks/useIsKeeper'
import { useAgentAcceptance } from '@/hooks/useAgentAcceptance'
import { VerdictLine } from '@/components/Agents/VerdictLine'
import { CheckedTools } from '@/components/Agents/CheckedTools'
import { useAgentAvatars } from '@/hooks/useAgentAvatars'
import { AgentFace } from '@/components/Chat/AgentFace'
import { MyAgentPackage } from '@/components/Agents/MyAgentPackage'
import { useUserLevel } from '@/hooks/useUserLevel'
import { CrewOrbit } from '@/components/Kit/CrewOrbit'
import { KitSnow } from '@/components/Kit/KitSnow'
import { studioCopy } from '@/components/Studio/copy'
import { AllAgentsCard } from '@/components/Agents/AllAgentsCard'
import './Agents.css'
import { KitCard, KitLink } from '../components/Kit/controls'

const copy = {
  en: {
    eyebrow: 'T27 · AGENTS',
    title: 'Your digital twin and its agents.',
    intro:
      'They answer clients in your voice, make reels and keep the plan. One subscription opens them all.',
    hire: 'Open',
    proof: 'What it leaves you',
    skills: 'What it does',
    connect: 'Already have an agent?',
    connectBody:
      'Connect Claude, Codex or any MCP client with a personal T27 key. It acts only as you.',
    connectCta: 'Connect it',
    trainees: 'In training · only admins see this',
    preview: 'Open as the owner',
    streak: 'Daily checks passed in a row: {n} of 7',
  },
  ru: {
    eyebrow: 'T27 · АГЕНТЫ', // cyrillic-ok
    title: 'Твой цифровой двойник и его агенты.', // cyrillic-ok
    intro:
      'Отвечают клиентам твоим голосом, снимают рилсы и ведут план. Одна подписка открывает всех.', // cyrillic-ok
    hire: 'Открыть', // cyrillic-ok
    proof: 'Что останется у тебя', // cyrillic-ok
    skills: 'Что умеет', // cyrillic-ok
    connect: 'Уже есть свой агент?', // cyrillic-ok
    connectBody:
      'Подключи Claude, Codex или любой MCP-клиент личным ключом T27. Он действует только от твоего имени.', // cyrillic-ok
    connectCta: 'Подключить', // cyrillic-ok
    trainees: 'На обучении · видно только админам', // cyrillic-ok
    preview: 'Открыть как владелец', // cyrillic-ok
    streak: 'Ежедневных проверок подряд: {n} из 7', // cyrillic-ok
  },
} as const

/**
 * WHAT A PERSON CAN HAVE TODAY, AND ONE PRICE (owner, 2026-12-26: "delete the
 * old information, do not confuse people"). The page used to open with counts
 * of agents in training, a creator's share and a token contract that was never
 * switched on. A trainee is work in progress: only a keeper sees it, below.
 */
export function AgentsPage() {
  const { lang } = useLanguage()
  const l: Language = lang === 'ru' ? 'ru' : 'en'
  const text = copy[l]
  /* The measured half of the card: the last acceptance run, per agent. */
  const verdicts = useAgentAcceptance()
  const faces = useAgentAvatars()
  /*
   * Someone who already has an agent is shown theirs, not the sale (owner,
   * 2026-10-02). The admin's own view keeps the sale: it is what they test.
   */
  const { level, packages } = useUserLevel()
  const owner = level && level !== 'admin' ? level : null
  // A keeper may open a trainee (#2957); asked only if there is one.
  const keeper = useIsKeeper(
    MARKETPLACE_AGENTS.some(agent => agent.status !== 'live')
  )
  /* HIRE BY EVIDENCE (#2956): seven passing checks open a trainee to all. */
  const open = MARKETPLACE_AGENTS.filter(
    agent => agent.status === 'live' || verdicts?.[agent.id]?.earned === true
  )
  const trainees = MARKETPLACE_AGENTS.filter(agent => !open.includes(agent))

  const card = (agent: (typeof MARKETPLACE_AGENTS)[number], ready: boolean) => (
    <KitCard
      as="article"
      className={`agent-card agent-card--${agent.status}`}
      key={agent.id}
    >
      <div className="agent-card__head">
        <AgentFace
          className="agent-card__icon"
          icon={agent.icon}
          url={faces[agent.id]}
        />
        <div>
          <h2>{agent.name[l]}</h2>
          <p className="agent-card__role">{agent.role[l]}</p>
        </div>
      </div>
      <p className="agent-card__promise">{agent.promise[l]}</p>
      <div className="agent-card__section">
        <h3>{text.skills}</h3>
        <ul className="agent-card__chips">
          {agent.skills.map(skill => (
            <li key={skill.en}>{skill[l]}</li>
          ))}
        </ul>
      </div>
      {agent.evidence.length > 0 ? (
        <div className="agent-card__section">
          <h3>{text.proof}</h3>
          <ul className="agent-card__evidence">
            {agent.evidence.map(item => (
              <li key={item.en}>{item[l]}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {verdicts?.[agent.id] ? (
        /* What was measured, next to what is promised; a failure too. */
        <>
          <VerdictLine
            className="agent-card__checked"
            verdict={verdicts[agent.id]}
            lang={l}
          />
          <CheckedTools
            className="agent-card__calls"
            verdict={verdicts[agent.id]}
            lang={l}
          />
        </>
      ) : null}
      {!ready && typeof verdicts?.[agent.id]?.streak === 'number' ? (
        <p className="agent-card__streak">
          {text.streak.replace('{n}', String(verdicts[agent.id].streak))}
        </p>
      ) : null}
      <Link
        className={`agent-card__cta${ready ? '' : ' agent-card__cta--preview'}`}
        to={`/agents/${agent.id}/work`}
      >
        {ready ? text.hire : text.preview} <span aria-hidden="true">→</span>
      </Link>
    </KitCard>
  )

  return (
    <div className="agents-page kit-sky">
      <KitSnow />
      <Header />
      <main className="agents-main" id="main-content">
        <header className="agents-hero">
          <p className="agents-eyebrow">{text.eyebrow}</p>
          <h1>{text.title}</h1>
          <p className="agents-intro">{text.intro}</p>
          {/* A press on TRI opens the chat that makes presentations. */}
          <CrewOrbit
            label={text.eyebrow}
            hints={studioCopy(l).crew}
            hrefOf={id => (id === 'tri' ? '/chat?make=deck' : `/chat?to=${id}`)}
          />
        </header>

        <section className="agents-packages" id="packages">
          {owner ? (
            <MyAgentPackage level={owner} packages={packages} lang={l} />
          ) : (
            <AllAgentsCard lang={l} />
          )}
        </section>

        <section className="agents-grid" aria-label={text.eyebrow}>
          {open.map(agent => card(agent, true))}
        </section>

        <KitCard as="section" className="harness-callout">
          <div>
            <h2>{text.connect}</h2>
            <p>{text.connectBody}</p>
          </div>
          <KitLink own to="/agents/connect" className="harness-callout__cta">
            {text.connectCta} <span aria-hidden="true">→</span>
          </KitLink>
        </KitCard>

        {keeper && trainees.length > 0 ? (
          <section className="agents-trainees">
            <p className="agents-eyebrow">{text.trainees}</p>
            <div className="agents-grid">
              {trainees.map(agent => card(agent, false))}
            </div>
          </section>
        ) : null}
      </main>
    </div>
  )
}

export default AgentsPage
