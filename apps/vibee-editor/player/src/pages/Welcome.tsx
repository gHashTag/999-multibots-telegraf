import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { AgentCommandSection } from '@/components/Agents/AgentCommandSection'
import { useLanguage, type Language } from '@/hooks/useLanguage'
import { markWelcomed } from '@/lib/welcomeMemory'
import { reportWelcomeStep } from '@/lib/traffic'
import './Welcome.css'

const copy = {
  en: {
    eyebrow: 'T27 · AGENT TEAM',
    title: 'Hire an outcome, not a chat.',
    outcome:
      'Hermes handles the conversation. DeepSeek Harness runs the tools, checks and tests.',
    lead: 'Every agent you hire gets its own Telegram bot. Each card shows its scope, what it does and what proves the work.',
    points: [
      [
        'Orchestration and execution',
        'Hermes takes the conversation; DeepSeek Harness runs the tools, checks and tests.',
      ],
      [
        'Proof, not adjectives',
        'A saved thread, visible tool calls and acceptance receipts decide whether a job is done.',
      ],
      [
        'Its own bot',
        'Every hired agent gets a separate Telegram bot; the team sets it up.',
      ],
    ],
    later: 'Skip',
    laterLabel: 'Skip the introduction and open the feed',
    lang: 'Русский',
    feed: 'Open the feed',
    allAgents: 'All agents',
  },
  ru: {
    eyebrow: 'T27 · КОМАНДА АГЕНТОВ',
    title: 'Нанимайте результат, а не чат.',
    outcome:
      'Hermes ведёт диалог. DeepSeek Harness запускает инструменты, проверки и тесты.',
    lead: 'Каждый нанятый агент получает своего Telegram-бота. На карточке — зона, что она делает и чем подтверждается работа.',
    points: [
      [
        'Оркестрация и исполнение',
        'Hermes ведёт диалог; DeepSeek Harness запускает инструменты, проверки и тесты.',
      ],
      [
        'Доказательства, не прилагательные',
        'Сохранённая переписка, видимые вызовы инструментов и подтверждения приёмки решают, закрыта ли задача.',
      ],
      [
        'Свой бот',
        'Каждый нанятый агент получает отдельного Telegram-бота; настраивает команда.',
      ],
    ],
    later: 'Пропустить',
    laterLabel: 'Пропустить знакомство и открыть ленту',
    lang: 'English',
    feed: 'Открыть ленту',
    allAgents: 'Все агенты',
  },
} as const

/**
 * THE FIRST SCREEN, REDUCED TO THE AGENT TEAM.
 *
 * The old welcome ladder carried the three paid packages, the portrait gift
 * and the ordering flow. The public demo page must show the two real agents
 * and no prices; SHOW_PACKAGES=false keeps the old catalogue and order paths
 * intact in the code for when they return.
 */
export function WelcomePage() {
  const { lang, setLang } = useLanguage()
  const l: Language = lang === 'ru' ? 'ru' : 'en'
  const text = copy[l]

  useEffect(() => {
    markWelcomed()
    void reportWelcomeStep('shown')
  }, [])

  return (
    <div className="welcome-page">
      <main className="welcome-main" id="main-content">
        <header className="welcome-hero">
          <div className="welcome-topline">
            <Link
              className="welcome-skip"
              to="/feed"
              aria-label={text.laterLabel}
              onClick={() => void reportWelcomeStep('skip')}
            >
              {text.later}
            </Link>
            <button
              type="button"
              className="welcome-lang"
              lang={l === 'ru' ? 'en' : 'ru'}
              onClick={() => {
                void reportWelcomeStep('lang')
                setLang(l === 'ru' ? 'en' : 'ru')
              }}
            >
              {text.lang}
            </button>
          </div>
          <h1>{text.title}</h1>
          <p className="welcome-outcome">{text.outcome}</p>
          <p className="welcome-lead">{text.lead}</p>
          <ul className="welcome-points">
            {text.points.map(([title, body]) => (
              <li key={title}>
                <strong>{title}</strong>
                <span>{body}</span>
              </li>
            ))}
          </ul>
        </header>

        <AgentCommandSection />

        <nav className="welcome-exits">
          <Link
            className="welcome-exit welcome-exit--quiet"
            to="/feed"
            onClick={() => void reportWelcomeStep('market')}
          >
            {text.feed} <span aria-hidden="true">→</span>
          </Link>
          <Link
            className="welcome-exit welcome-exit--quiet"
            to="/agents"
            onClick={() => void reportWelcomeStep('market')}
          >
            {text.allAgents} <span aria-hidden="true">→</span>
          </Link>
        </nav>
      </main>
    </div>
  )
}

export default WelcomePage
