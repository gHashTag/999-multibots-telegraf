/**
 * THE GOLDEN CHAIN, ON THE RIGHT OF THE CHAT OF QUEEN (automation/room-queen.t27):
 * every open change at the stage where it stands, what the owner has to decide,
 * and what she may do. She looks by herself; a press asks her to look now.
 */
import { useState } from 'react'
import { ArrowUpRight, RotateCw, X } from 'lucide-react'
import { AgStateDot, type AgState } from '@/components/Kit/agent'
import { KitButton } from '@/components/Kit/controls'
import type { Lang } from '@/lib/studio'
import { useChain } from '@/lib/queenChain'
import {
  ACTS,
  C_RED,
  LEVEL,
  STAGES,
  TICK_MIN,
} from '../../../../packages/vibee-atoms/src/spec/room-queen.gen'
import type { ChainLink } from '../../../../packages/vibee-atoms/src/room-queen'
import { roomCopy } from './copy'
import './Queen.css'

/** The dot of the kit: what goes on is metal, what waits for a word is amber. */
const dotOf = (l: ChainLink): AgState =>
  l.checks === C_RED
    ? 'error'
    : l.owner
      ? 'warning'
      : l.stage === STAGES.length - 1
        ? 'done'
        : 'ongoing'

const short = (repo: string) => repo.split('/')[1]

export function QueenChain({
  lang,
  beat,
  onClose,
}: {
  lang: Lang
  /** Grows with every line of the talk: she looked and spoke. */
  beat: number
  onClose: () => void
}) {
  const q = roomCopy(lang).queen
  const w = roomCopy(lang).workspace
  const { chain, state, look } = useChain(beat)
  const [stage, setStage] = useState<number | null>(null)
  const links = chain?.links ?? []
  const shown = stage === null ? links : links.filter(l => l.stage === stage)
  return (
    <aside className="room-workspace queen-chain" aria-label={q.title}>
      <header className="room-workspace__head">
        <div className="room-workspace__title">
          <b>{q.title}</b>
          <small role="status">
            {state === 'looking'
              ? q.looking
              : state === 'early'
                ? q.early
                : chain
                  ? q.at(new Date(chain.at).toLocaleTimeString(lang))
                  : q.never}
          </small>
        </div>
        <KitButton
          role="round"
          aria-label={q.look}
          title={q.look}
          disabled={state === 'looking'}
          onClick={() => void look()}
        >
          <RotateCw size={18} />
        </KitButton>
        <KitButton
          role="round"
          aria-label={w.close}
          title={w.close}
          onClick={onClose}
        >
          <X size={20} />
        </KitButton>
      </header>

      <div className="room-workspace__tabs" role="group" aria-label={q.title}>
        {STAGES.map((id, i) => {
          const n = links.filter(l => l.stage === i).length
          return (
            <KitButton
              key={id}
              role="tab"
              className="room-workspace__tab"
              aria-pressed={stage === i}
              onClick={() => setStage(s => (s === i ? null : i))}
            >
              {q.stages[id]}
              {n ? <i>{n}</i> : null}
            </KitButton>
          )
        })}
      </div>

      <div className="room-workspace__scroll">
        {chain?.repos.some(r => r.red || r.error) ? (
          <ul className="queen-chain__repos">
            {chain.repos
              .filter(r => r.red || r.error)
              .map(r => (
                <li key={r.repo}>
                  <AgStateDot state={r.error ? 'warning' : 'error'} />
                  <b>{short(r.repo)}</b>
                  <span>{r.error ? q.deaf : q.red}</span>
                </li>
              ))}
          </ul>
        ) : null}
        {chain && !shown.length ? <p>{q.none}</p> : null}
        <ul className="queen-chain__links">
          {shown.map(l => (
            <Link key={`${l.repo}#${l.n}`} link={l} why={q.why(l)} />
          ))}
        </ul>
        <details className="queen-chain__law">
          <summary>{q.law}</summary>
          <p>{q.every(TICK_MIN)}</p>
          {[0, 1, 2].map(level => (
            <p key={level}>
              <b>{q.levels[level]}</b>{' '}
              {ACTS.filter((_, i) => LEVEL[i] === level)
                .map(a => q.acts[a])
                .join(', ')}
            </p>
          ))}
        </details>
      </div>
    </aside>
  )
}

const Link = ({ link, why }: { link: ChainLink; why: string }) => (
  <li>
    <a href={link.url} target="_blank" rel="noopener noreferrer">
      <AgStateDot state={dotOf(link)} />
      <b>{link.title}</b>
      <ArrowUpRight size={16} aria-hidden />
      <span className="queen-chain__name">
        {short(link.repo)} #{link.n}
      </span>
      <span className="queen-chain__why">{why}</span>
    </a>
  </li>
)
