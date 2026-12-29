import { Link } from 'react-router-dom'
import { Clapperboard, Headset, Wrench } from 'lucide-react'
import {
  agentPackageById,
  agentPackageOrderUrl,
  tryableAgentOf,
} from '../../../../packages/vibee-atoms/src/agent-packages'
import type { Language } from '@/hooks/useLanguage'
import { openTelegramLink } from '@/lib/telegram'
import { allAgentsPrice } from './onePrice'
import { tryFreeNote } from './tryFree'
import './AllAgentsCard.css'
import { KitLink } from '../Kit/controls'

/**
 * ONE PRICE FOR ALL AGENTS (owner, 2026-12-26: "we have one price, 10000 Stars
 * a month for all agents"). It replaces the three package cards at $100, $160
 * and $200, which stood beside the club's own 10000 and contradicted it.
 *
 * There is one door to pay as well: the button leads to the welcome road, whose
 * third step is the club subscription. That step reads the price and the tokens
 * from the server, so nothing is charged from here.
 */
export const copy = {
  en: {
    name: 'All agents',
    month: 'a month',
    note: 'One Telegram Stars subscription · cancel any time',
    agents: [
      [
        'Manager',
        'answers clients in your tone and keeps the leads in the CRM',
      ],
      ['Blogger', 'reels with your face and voice, a content plan and posts'],
      ['Developer', 'skills and tools for your own tasks'],
    ],
    go: (price: string) => `Open for ${price} ★ a month`,
    ask: 'Ask the team',
    tryFirst: 'Try it first',
    tryLabel: 'Try it first: the Blogger agent, free',
  },
  ru: {
    name: 'Все агенты', // cyrillic-ok
    month: 'в месяц', // cyrillic-ok
    note: 'Одна подписка звёздами Telegram · отмена в любой момент', // cyrillic-ok
    agents: [
      ['Менеджер', 'отвечает клиентам в твоём тоне и ведёт заявки в CRM'], // cyrillic-ok
      ['Блогер', 'рилсы с твоим лицом и голосом, контент-план и посты'], // cyrillic-ok
      ['Разработчик', 'навыки и инструменты под твои задачи'], // cyrillic-ok
    ],
    go: (price: string) => `Открыть за ${price} ★ в месяц`, // cyrillic-ok
    ask: 'Спросить команду', // cyrillic-ok
    tryFirst: 'Сначала попробовать', // cyrillic-ok
    tryLabel: 'Сначала попробовать: агент Блогер, бесплатно', // cyrillic-ok
  },
} as const

const ICONS = [Headset, Clapperboard, Wrench]

export function AllAgentsCard({
  lang,
  onAction,
}: {
  lang: Language
  /** Told which button was pressed: the welcome screen counts it for its heat map. */
  onAction?: (action: 'buy' | 'order' | 'try') => void
}) {
  const l = lang === 'ru' ? 'ru' : 'en'
  const text = copy[l]
  // The order link and the live agent to try are the catalogue's, not a copy.
  const pkg = agentPackageById('blogger')
  const tryable = pkg && tryableAgentOf(pkg)
  return (
    <article className="all-agents" data-testid="all-agents">
      <div className="all-agents__offer">
        <h3>{text.name}</h3>
        <p className="all-agents__price">
          <strong>{allAgentsPrice(l)}</strong> <span>★ {text.month}</span>
        </p>
        <p className="all-agents__note">{text.note}</p>
      </div>
      <ul className="all-agents__list">
        {text.agents.map(([name, does], i) => {
          const Icon = ICONS[i]
          return (
            <li key={name}>
              <Icon size={20} strokeWidth={1.5} aria-hidden="true" />
              <span>
                <b>{name}</b> {does}
              </span>
            </li>
          )
        })}
      </ul>
      <div className="all-agents__actions">
        <KitLink
          role="primary"
          own
          className="all-agents__go"
          to="/profile"
          onClick={() => onAction?.('buy')}
        >
          {text.go(allAgentsPrice(l))}
        </KitLink>
        {tryable ? (
          <Link
            className="all-agents__quiet"
            to={`/agents/${tryable}/work`}
            aria-label={text.tryLabel}
            onClick={() => onAction?.('try')}
          >
            {text.tryFirst}
          </Link>
        ) : null}
        {pkg ? (
          <a
            className="all-agents__quiet"
            href={agentPackageOrderUrl(pkg)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={event => {
              onAction?.('order')
              if (openTelegramLink(agentPackageOrderUrl(pkg)))
                event.preventDefault()
            }}
          >
            {text.ask}
          </a>
        ) : null}
      </div>
      {tryable ? (
        <p className="all-agents__note all-agents__try-note">
          {tryFreeNote(l)}
        </p>
      ) : null}
    </article>
  )
}
