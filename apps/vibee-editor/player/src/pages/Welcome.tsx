import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { MARKETPLACE_AGENTS } from '../../../packages/vibee-atoms/src/agent-marketplace'
import { useLanguage, type Language } from '@/hooks/useLanguage'
import { useAgentAvatars } from '@/hooks/useAgentAvatars'
import { useAgentAcceptance } from '@/hooks/useAgentAcceptance'
import { AgentFace } from '@/components/Chat/AgentFace'
import { AllAgentsCard } from '@/components/Agents/AllAgentsCard'
import { allAgentsPrice } from '@/components/Agents/onePrice'
import { VerdictLine } from '@/components/Agents/VerdictLine'
import { CheckedTools } from '@/components/Agents/CheckedTools'
import { tryFreeNote } from '@/components/Agents/tryFree'
import { markWelcomed } from '@/lib/welcomeMemory'
import { reportWelcomeStep } from '@/lib/traffic'
import { FirstScreen } from '@/components/Welcome/FirstScreen'
import { rememberDoor } from '@/lib/door'
import { launchStartParam } from '@/lib/telegram'
import {
  doorId,
  doorOf,
  doorOfStart,
} from '../../../packages/vibee-atoms/src/welcome-doors'
import '@/components/Kit/kit.css'
import './Welcome.css'
import { KitAnchor, KitLink } from '../components/Kit/controls'

/** Where the free presentation is made: the chat on the front page of t27.ai. */
const DECK_DOOR = { en: 'https://t27.ai/', ru: 'https://t27.ai/ru/' } as const

const copy = {
  en: {
    eyebrow: 'T27',
    title: 'All agents for one price.',
    outcome: (price: string) => `${price} ★ a month for all agents.`,
    lead: 'The agents work for you around the clock.',
    points: [
      [
        'Its own bot',
        'On request the team sets up a separate Telegram bot in your name.',
      ],
      [
        'Your face and voice',
        'Reels with a clone of your own face and voice, not a stock avatar.',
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
    giftBody:
      'Name a subject. The agent writes the slides and draws a picture for each one. Take it away as a PDF, pictures or a video, sized for any social network.',
    giftCta: 'Make a presentation',
    giftShort: 'Make a presentation · free',
    packages: 'One price for all agents',
    how: 'What happens next',
    steps: [
      [
        'You choose how to pay',
        'Stars in Telegram, roubles by card or TON. One subscription for a month opens all the agents.',
      ],
      [
        'Your SOUL.md is written ahead',
        'The draft comes from your own profile and channel; you check it.',
      ],
      [
        'The agents start working',
        'A message to a person leaves only after you confirm it.',
      ],
    ],
    allAgents: 'All agents',
    order: (price: string) => `All agents · ${price} ★ a month`,
    later: 'Skip',
    laterLabel: 'Skip the introduction and open the feed',
    start: 'Start',
    lang: 'Русский',
  },
  ru: {
    eyebrow: 'T27',
    title: 'Все агенты по одной цене.',
    outcome: (price: string) => `${price} ★ в месяц за всех агентов.`,
    lead: 'Агенты работают на тебя круглосуточно.',
    points: [
      [
        'Свой бот',
        'По заявке команда настраивает отдельного Telegram-бота на твоё имя.',
      ],
      [
        'Твоё лицо и голос',
        'Рилсы с клоном твоего лица и голоса, а не стоковый аватар.',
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
    giftBody:
      'Назови тему. Агент напишет слайды и нарисует картинку к каждому. Скачай PDF, картинки или видео в размере для любой соцсети.',
    giftCta: 'Сделать презентацию',
    giftShort: 'Сделать презентацию · бесплатно',
    packages: 'Одна цена за всех агентов',
    how: 'Что будет дальше',
    steps: [
      [
        'Ты выбираешь способ оплаты',
        'Звёзды в Telegram, рубли картой или TON. Одна подписка на месяц открывает всех агентов.',
      ],
      [
        'SOUL.md заполняется за тебя',
        'Черновик берётся из твоего профиля и канала, ты его проверяешь.',
      ],
      [
        'Агенты начинают работать',
        'Сообщение человеку уходит только после твоего подтверждения.',
      ],
    ],
    allAgents: 'Все агенты',
    order: (price: string) => `Все агенты · ${price} ★ в месяц`,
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
 * market catalogue, the price is the one price (AllAgentsCard).
 *
 * The three points are claims, and each is held to the catalogue it rests on
 * (welcome-claims.test.ts). They used to speak of "each agent" in the present
 * tense; a separate bot is what the team sets up on request.
 */
export function WelcomePage() {
  const { lang, setLang } = useLanguage()
  // /welcome/<door> is a client bot's own entrance; its focus is kept for the
  // sign-in and the road. A name the table does not have is the general one.
  const { door: asked } = useParams()
  const askedId = doorId(asked)
  // A client bot's own entrance is named by its route or its start param.
  // The general /welcome is always the main digital twin, never the last
  // client door this browser happened to visit.
  const startId = doorOfStart(launchStartParam())
  const door = doorOf(askedId ?? startId ?? 't27')
  useEffect(() => {
    if (askedId) rememberDoor(askedId)
  }, [askedId])
  const l: Language = lang === 'ru' ? 'ru' : 'en'
  const text = copy[l]
  const faces = useAgentAvatars()
  const verdicts = useAgentAcceptance()
  const working = MARKETPLACE_AGENTS.filter(agent => agent.status === 'live')
  /* THE LADDER: the twin, what the agents do, the free step, the one price. */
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
            <p className="welcome-eyebrow">
              {door.id === 't27' ? text.eyebrow : `T27 · ${door.name}`}
            </p>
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
          <FirstScreen door={door} lang={l}>
            <KitLink
              role="primary"
              own
              className="door-stage__go"
              to="/profile"
            >
              {text.start} <span aria-hidden="true">→</span>
            </KitLink>
          </FirstScreen>
        </header>

        <section className="welcome-hire" aria-labelledby="welcome-hire-title">
          <h2 className="welcome-hire__title" id="welcome-hire-title">
            {text.title}
          </h2>
          <p className="welcome-outcome">{text.outcome(allAgentsPrice(l))}</p>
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
          <p className="welcome-gift__title">{door.gift[l]}</p>
          <p className="welcome-gift__body">{text.giftBody}</p>
          <KitAnchor
            role="primary"
            own
            className="welcome-gift__cta"
            href={DECK_DOOR[l]}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => void reportWelcomeStep('gift')}
          >
            {text.giftCta} <span aria-hidden="true">→</span>
          </KitAnchor>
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
          <AllAgentsCard
            lang={l}
            onAction={action =>
              void reportWelcomeStep(
                action === 'buy'
                  ? 'package_buy'
                  : action === 'order'
                    ? 'package_order'
                    : 'package_try',
                'blogger'
              )
            }
          />
        </section>

        {/* Pinned to the bottom, so the one main action is always in reach. */}
        <nav className="welcome-exits">
          {atPackages ? (
            <KitLink
              role="primary"
              own
              className="welcome-exit welcome-exit--primary"
              data-stage="order"
              to="/pay"
              onClick={() => void reportWelcomeStep('pinned_order', 'blogger')}
            >
              {text.order(allAgentsPrice(l))} <span aria-hidden="true">→</span>
            </KitLink>
          ) : (
            <KitAnchor
              role="primary"
              own
              className="welcome-exit welcome-exit--primary"
              data-stage="gift"
              href={DECK_DOOR[l]}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => void reportWelcomeStep('pinned_gift')}
            >
              {text.giftShort} <span aria-hidden="true">→</span>
            </KitAnchor>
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
