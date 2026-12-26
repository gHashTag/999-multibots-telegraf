import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bot, CheckCircle2 } from 'lucide-react'
import { MARKETPLACE_AGENTS } from '../../../packages/vibee-atoms/src/agent-marketplace'
import {
  AGENT_PACKAGES,
  agentPackageOrderUrl,
} from '../../../packages/vibee-atoms/src/agent-packages'
import {
  MONTH_DAYS,
  monthTokens,
  REEL_TOKENS,
  reelsIn,
  WARN_DAYS_FIRST,
} from '../../../packages/vibee-atoms/src/token-wallet'
import { useLanguage, type Language } from '@/hooks/useLanguage'
import { useAgentAvatars } from '@/hooks/useAgentAvatars'
import { useAgentAcceptance } from '@/hooks/useAgentAcceptance'
import { AgentFace } from '@/components/Chat/AgentFace'
import { PackageCards } from '@/components/Agents/PackageCards'
import { VerdictLine } from '@/components/Agents/VerdictLine'
import { CheckedTools } from '@/components/Agents/CheckedTools'
import { tryFreeNote } from '@/components/Agents/tryFree'
import { markWelcomed } from '@/lib/welcomeMemory'
import { openTelegramLink } from '@/lib/telegram'
import { reportWelcomeStep } from '@/lib/traffic'
import { StarArt } from '@/components/Kit/StarArt'
import '@/components/Kit/kit.css'
import './Welcome.css'

/** Where the free presentation is made: the chat on the front page of t27.ai. */
const DECK_DOOR = { en: 'https://t27.ai/', ru: 'https://t27.ai/ru/' } as const

const copy = {
  en: {
    eyebrow: 'T27 · AGENT MARKET',
    title: 'Hire an AI agent that lives in its own Telegram bot.',
    outcome: (agent: string, reels: number) =>
      `${agent}: ≈${reels} reels with your face, every month.`,
    lead: 'Hire an outcome, not a chat. Every agent you hire gets a bot of its own and works for you around the clock.',
    points: [
      [
        'Its own bot',
        'Every agent you order gets a separate Telegram bot in your name; the team sets it up.',
      ],
      [
        'Your face and voice',
        'From the Blogger Agent up: reels with a clone of your own face and voice, not a stock avatar.',
      ],
      [
        'Work with receipts',
        "Each live agent's card below says what proves its work; a job without live receipts is not done.",
      ],
    ],
    working: 'Working now',
    open: 'Details',
    talk: 'Talk to the agent',
    talkLabel: (name: string) => `Talk to the agent: ${name}, free`,
    proof: 'What proves the job',
    gift: 'Start here, free',
    giftTitle: 'A presentation on your subject',
    giftBody:
      'Name a subject. The agent writes the slides and draws a picture for each one. Take it away as a PDF, pictures or a video, sized for any social network.',
    giftCta: 'Make a presentation',
    giftShort: 'Make a presentation · free',
    packages: 'Agents to order',
    packagesLead:
      'One price a month, setup included; the team sets the bot up for you.',
    wallet: 'What a month buys',
    walletRows: (perUsd: number, days: number, warn: number) =>
      [
        [
          'An allowance in tokens',
          `Every month includes the agent's tokens, at $1 = ${perUsd} tokens.`,
        ],
        [
          `A month lives ${days} days`,
          `What is not spent burns, so the agent makes content instead of saving it. We remind you ${warn} days before.`,
        ],
      ] as const,
    priceReel: (tokens: number) => `a story reel ≈ ${tokens} tokens`,
    how: 'What happens after you order',
    steps: [
      [
        'You pay in Stars, or ask first',
        'The month is paid in Stars; the team gets your order at once.',
      ],
      [
        'The team writes to you',
        'In the same chat: your tasks, your tone, what the agent may do.',
      ],
      [
        'Your bot goes live',
        'The agent is checked on your account first; then you pay in Stars every month.',
      ],
    ],
    allAgents: 'All agents',
    order: (name: string) => `Order: ${name}`,
    later: 'Skip',
    laterLabel: 'Skip the introduction and open the feed',
    start: 'Start',
    lang: 'Русский',
  },
  ru: {
    eyebrow: 'T27 · РЫНОК АГЕНТОВ',
    title: 'Найми ИИ-агента со своим Telegram-ботом.',
    outcome: (agent: string, reels: number) =>
      `${agent}: ≈${reels} рилсов с твоим лицом каждый месяц.`,
    lead: 'Нанимай результат, а не чат. Каждый нанятый агент получает своего бота и работает на тебя круглосуточно.',
    points: [
      [
        'Свой бот',
        'Каждый заказанный агент получает отдельного Telegram-бота на твоё имя; настраивает команда.',
      ],
      [
        'Твоё лицо и голос',
        'Начиная с «Агента-блогера»: рилсы с клоном твоего лица и голоса, а не стоковый аватар.',
      ],
      [
        'Работа с доказательствами',
        'На карточке живого агента ниже написано, чем подтверждается его работа; без живых подтверждений задача не закрыта.',
      ],
    ],
    working: 'Уже работают',
    open: 'Подробнее',
    talk: 'Написать агенту',
    talkLabel: (name: string) => `Написать агенту: ${name}, бесплатно`,
    proof: 'Чем подтверждается работа',
    gift: 'Начни бесплатно',
    giftTitle: 'Презентация на твою тему',
    giftBody:
      'Назови тему. Агент напишет слайды и нарисует картинку к каждому. Скачай PDF, картинки или видео в размере для любой соцсети.',
    giftCta: 'Сделать презентацию',
    giftShort: 'Сделать презентацию · бесплатно',
    packages: 'Агенты на заказ',
    packagesLead:
      'Одна цена в месяц, настройка включена; бота настраивает команда.',
    wallet: 'Что даёт месяц',
    walletRows: (perUsd: number, days: number, warn: number) =>
      [
        [
          'Лимит в токенах',
          `В каждый месяц входят токены агента по курсу $1 = ${perUsd} токенов.`,
        ],
        [
          `Месяц живёт ${days} дней`,
          `Что не потрачено — сгорает: агент делает контент, а не копит. Напомним за ${warn} дней.`,
        ],
      ] as const,
    priceReel: (tokens: number) => `рилс-история ≈ ${tokens} токенов`,
    how: 'Что будет после заказа',
    steps: [
      [
        'Ты платишь звёздами или сначала спрашиваешь',
        'Месяц оплачивается звёздами, команда сразу получает заказ.',
      ],
      [
        'Команда пишет тебе',
        'В том же чате: твои задачи, твой тон, что агенту можно делать.',
      ],
      [
        'Твой бот начинает работать',
        'Сначала агента проверяют на твоём аккаунте, дальше — оплата звёздами каждый месяц.',
      ],
    ],
    allAgents: 'Все агенты',
    order: (name: string) => `Заказать: ${name}`,
    later: 'Пропустить',
    laterLabel: 'Пропустить знакомство и открыть ленту',
    start: 'Начать', // cyrillic-ok
    lang: 'English',
  },
} as const

/**
 * THE FIRST SCREEN OF A FIRST LAUNCH (owner, 2026-09-30: "a welcome screen
 * right when the app opens"). LaunchRedirect sends a person here once; the
 * flag is set as soon as the screen is shown, so a reload, a return from the
 * bot or a closed app never brings it back uninvited. There is no start
 * parameter for it on purpose: a new one has to land in three mirrored route
 * tables at once (appLinksParity.test.ts), and nothing sends people back here.
 *
 * Nothing here is invented: the working agents are the live ones from the
 * market catalogue, the packages come from the one package catalogue.
 *
 * The three points are claims, and each is held to the catalogue it rests on
 * (welcome-claims.test.ts). They used to speak of "each agent" in the present
 * tense -- "answers from a Telegram bot of its own" -- while the one live
 * agent has no bot at all (no `bot` in agent-marketplace.ts): the own bot is
 * what an ORDERED agent gets, and the face-and-voice clone starts at the
 * Blogger package, not at Manager.
 */
export function WelcomePage() {
  const { lang, setLang, t } = useLanguage()
  const l: Language = lang === 'ru' ? 'ru' : 'en'
  const text = copy[l]
  const faces = useAgentAvatars()
  const verdicts = useAgentAcceptance()
  const working = MARKETPLACE_AGENTS.filter(agent => agent.status === 'live')
  /*
   * THE LADDER. Promise (what a month buys), the free step (a presentation, made on t27.ai), how
   * ordering works, then the packages in tokens and results. Every number
   * on the way comes from specs/automation/token-wallet.t27.
   */
  // The featured month is counted in reels, so it is always a media package.
  const media = AGENT_PACKAGES.filter(pkg => pkg.media)
  const featured = media.find(pkg => pkg.popular) ?? media[0]
  const featuredReels = reelsIn(monthTokens(featured.allowanceUsd))
  const packagesRef = useRef<HTMLElement>(null)
  const [atPackages, setAtPackages] = useState(false)

  useEffect(() => {
    markWelcomed()
    void reportWelcomeStep('shown')
  }, [])

  /*
   * THE HEATMAP. Each way off this screen, and reaching the packages, is
   * counted once per visit (lib/traffic.ts, render traffic.ts): the owner
   * reads which step loses people with crm_traffic. Nothing personal.
   */
  useEffect(() => {
    if (atPackages) void reportWelcomeStep('packages_seen')
  }, [atPackages])

  /*
   * THE PINNED BUTTON FOLLOWS THE LADDER: above the packages it offers the
   * gift (the free step), from the packages on it orders the featured one.
   * Without IntersectionObserver (old webviews, jsdom) it stays on the gift.
   */
  useEffect(() => {
    const el = packagesRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    // The bottom 40% of the screen does not count: the pinned bar covers
    // part of it, and a heading peeking out under the bar is not "in view".
    const seen = new IntersectionObserver(
      ([entry]) => {
        setAtPackages(entry.isIntersecting || entry.boundingClientRect.top < 0)
      },
      { rootMargin: '0px 0px -40% 0px' }
    )
    seen.observe(el)
    return () => seen.disconnect()
  }, [])

  return (
    <div className="welcome-page kit-sky">
      <main className="welcome-main" id="main-content">
        <header className="welcome-hero">
          <div className="welcome-topline">
            <p className="welcome-eyebrow">{text.eyebrow}</p>
            {/*
             * A way out on the first screen. The page is several screens
             * tall on a phone; somebody who came for the feed should not
             * have to scroll past the whole pitch to leave it.
             */}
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
          {/*
           * THE SAME FIRST SCREEN AS THE ROAD (owner, 2026-12-26: "the same
           * idea and design on the web, one whole"): its words, its art, its
           * stage. "Start" leads to the sign-in and on to the road's steps.
           */}
          <div className="welcome-stage kit-stage">
            <StarArt seed="value" icon={<Bot aria-hidden="true" />} />
            <h1>{t('welcome.value.title')}</h1>
            <p className="welcome-lead">{t('welcome.value.lead')}</p>
            <Link className="welcome-start" to="/profile">
              {text.start} <span aria-hidden="true">→</span>
            </Link>
            <ul className="welcome-can">
              {(['dm', 'reels', 'plan', 'blog'] as const).map(k => (
                <li key={k}>
                  <CheckCircle2 size={18} aria-hidden="true" />
                  <span>{t(`welcome.value.${k}`)}</span>
                </li>
              ))}
            </ul>
          </div>
        </header>

        <section className="welcome-hire" aria-labelledby="welcome-hire-title">
          <h2 className="welcome-hire__title" id="welcome-hire-title">
            {text.title}
          </h2>
          <p className="welcome-outcome">
            {text.outcome(featured.name[l], featuredReels)}
          </p>
          <p className="welcome-lead">{text.lead}</p>
          <ul className="welcome-points">
            {text.points.map(([title, body]) => (
              <li key={title}>
                <strong>{title}</strong>
                <span>{body}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="welcome-gift" aria-labelledby="welcome-gift-title">
          <h2 className="welcome-section-title" id="welcome-gift-title">
            {text.gift}
          </h2>
          <p className="welcome-gift__title">{text.giftTitle}</p>
          <p className="welcome-gift__body">{text.giftBody}</p>
          <a
            className="welcome-gift__cta"
            href={DECK_DOOR[l]}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => void reportWelcomeStep('gift')}
          >
            {text.giftCta} <span aria-hidden="true">→</span>
          </a>
        </section>

        {working.length > 0 ? (
          <section
            className="welcome-working"
            aria-labelledby="welcome-working-title"
          >
            <h2 className="welcome-section-title" id="welcome-working-title">
              {text.working}
            </h2>
            {working.map(agent => (
              <div key={agent.id} className="welcome-agent-card">
                <Link
                  className="welcome-agent"
                  to={`/agents/${agent.id}`}
                  onClick={() => void reportWelcomeStep('agent_open', agent.id)}
                >
                  <AgentFace
                    className="welcome-agent__face"
                    icon={agent.icon}
                    url={faces[agent.id]}
                  />
                  <span className="welcome-agent__text">
                    <strong>{agent.name[l]}</strong>
                    <span>{agent.role[l]}</span>
                  </span>
                  <span className="welcome-agent__open">
                    {text.open} <span aria-hidden="true">→</span>
                  </span>
                </Link>
                {/*
                 * The third point promises that a live agent's card says
                 * what proves its work. This is that card, so the proof is
                 * on it -- outside the link, so the link's name stays short.
                 */}
                {agent.evidence.length > 0 ? (
                  <div className="welcome-agent__proof">
                    {/*
                     * What was MEASURED above what is promised: the newest
                     * daily acceptance run, in the same words as the market
                     * card (verdictLine). A failure and a stale check are
                     * said plainly; no answer shows nothing, never "not
                     * checked".
                     */}
                    {verdicts?.[agent.id] ? (
                      <>
                        <VerdictLine
                          className="welcome-agent__checked"
                          verdict={verdicts[agent.id]}
                          lang={l}
                          withStreak
                        />
                        <CheckedTools
                          className="welcome-agent__calls"
                          verdict={verdicts[agent.id]}
                          lang={l}
                        />
                      </>
                    ) : null}
                    <h3 id={`welcome-proof-${agent.id}`}>{text.proof}</h3>
                    <ul aria-labelledby={`welcome-proof-${agent.id}`}>
                      {agent.evidence.map(item => (
                        <li key={item.en}>{item[l]}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {/*
                 * THE SHORTEST WAY TO A FIRST ANSWER. The card's own link
                 * opens the agent's dashboard (details, checks); talking to
                 * it used to wait two sections down, on a package card.
                 * Competitors put "Chat with Ava" (Artisan) or "Try for
                 * free" with its condition (Lindy) at the first mention of
                 * the agent -- so does this, with what it costs under it.
                 */}
                <div className="welcome-agent__try">
                  <Link
                    className="welcome-agent__talk"
                    to={`/agents/${agent.id}/work`}
                    aria-label={text.talkLabel(agent.name[l])}
                    onClick={() =>
                      void reportWelcomeStep('agent_talk', agent.id)
                    }
                  >
                    {text.talk} <span aria-hidden="true">→</span>
                  </Link>
                  <p>{tryFreeNote(l)}</p>
                </div>
              </div>
            ))}
          </section>
        ) : null}

        <section className="welcome-how" aria-labelledby="welcome-how-title">
          <h2 className="welcome-section-title" id="welcome-how-title">
            {text.how}
          </h2>
          <ol className="welcome-steps">
            {text.steps.map(([title, body]) => (
              <li key={title}>
                <strong>{title}</strong>
                <span>{body}</span>
              </li>
            ))}
          </ol>
        </section>

        <section
          ref={packagesRef}
          className="welcome-packages"
          aria-labelledby="welcome-packages-title"
        >
          <h2 className="welcome-section-title" id="welcome-packages-title">
            {text.packages}
          </h2>
          <p className="welcome-packages__lead">{text.packagesLead}</p>
          <div className="welcome-wallet">
            <h3>{text.wallet}</h3>
            <dl>
              {text
                .walletRows(monthTokens(1), MONTH_DAYS, WARN_DAYS_FIRST)
                .map(([term, detail]) => (
                  <div key={term}>
                    <dt>{term}</dt>
                    <dd>{detail}</dd>
                  </div>
                ))}
            </dl>
            <p className="welcome-wallet__prices">
              {text.priceReel(REEL_TOKENS)}
            </p>
          </div>
          <PackageCards
            lang={l}
            onAction={(action, id) =>
              void reportWelcomeStep(
                action === 'order'
                  ? 'package_order'
                  : action === 'buy'
                    ? 'package_buy'
                    : 'package_try',
                id
              )
            }
          />
        </section>

        {/* Pinned to the bottom, so the one main action is always in reach. */}
        <nav className="welcome-exits">
          {atPackages ? (
            <a
              className="welcome-exit welcome-exit--primary"
              data-stage="order"
              href={agentPackageOrderUrl(featured)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={event => {
                void reportWelcomeStep('pinned_order', featured.id)
                if (openTelegramLink(agentPackageOrderUrl(featured)))
                  event.preventDefault()
              }}
            >
              {text.order(featured.name[l])} <span aria-hidden="true">→</span>
            </a>
          ) : (
            <a
              className="welcome-exit welcome-exit--primary"
              data-stage="gift"
              href={DECK_DOOR[l]}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => void reportWelcomeStep('pinned_gift')}
            >
              {text.giftShort} <span aria-hidden="true">→</span>
            </a>
          )}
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
