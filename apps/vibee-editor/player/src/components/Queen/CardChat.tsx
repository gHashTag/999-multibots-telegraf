import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useAtom, useAtomValue } from 'jotai'
import { DetentSheet } from '@/components/DetentSheet/DetentSheet'
import type { Detent } from '@/lib/sheetDetents'
import { taskMessagesAtomFor } from '@/atoms/agentChat'
import {
  agentBusyThreadsAtom,
  isAgentBusy,
  sendOrQueue,
  stopAgent,
  threadKeyOf,
} from '@/lib/agentStream'
import {
  adoptHistory,
  shouldAdoptHistory,
  turnsFromResponse,
} from '@/lib/agentHistory'
import { CARD_SHEET, cardFromHistory, type OpenCard } from '@/lib/cardChat'
import { answerFor, cardStates, parseCards } from '@/lib/agentCards'
import { readCardStatus, type CardStatus } from '@/lib/cardStatus'
import {
  COLUMN_NAMES,
  columnCode,
  moveChoice,
  readMoveOffer,
  requestMove,
} from '@/lib/cardMove'
import {
  lastIdOf,
  subscribeThread,
  type Work,
  workShown,
} from '@/lib/threadLive'
import * as SPEC from '@/spec/kanban-card-chat.gen'
import { AgentCards } from '@/components/Chat/AgentCards'
import { BeeLog } from '@/components/Queen/BeeLog'
import { useBeeWork } from '@/hooks/useBeeWork'
import { toolCount } from '@/lib/cardWork'
import { useLanguage } from '@/hooks/useLanguage'
import { API_BASE } from '@/config'
import { authHeaders } from '@/lib/apiFetch'
import { KitAnchor, KitArea, KitButton } from '@/components/Kit/controls'
import './CardChat.css'

/**
 * THE CARD'S CONVERSATION, OVER THE BOARD (spec kanban-card-chat.t27).
 *
 * Mobile first: the sheet rises to HALF so the board stays in sight above it;
 * a drag, or a focus in the composer, takes it to FULL. The composer is pinned
 * to the bottom at every height (COMPOSER_PINNED). GitHub is a small link in
 * the header, never the tap (GITHUB_IS_SECONDARY). The history is the
 * server's task thread -- the same rows `tri card` and any A2A agent write --
 * so what an outside agent said is here when the person opens the card.
 *
 * v2: under the title, the pull requests that name the issue and their
 * checks (lib/cardStatus.ts) -- said as "not measured" when GitHub would not
 * answer, never as "no PR". The agent proposes with approve/decline cards
 * and acts on the tap (ACTIONS_ON_TAP_ONLY); the column is the Queen's
 * verdict, so no move is offered (MOVE_OFFERED false).
 *
 * v5: the thread is live while the sheet is open (lib/threadLive.ts): a
 * turn another agent writes into this task brings a fresh read of the
 * history. And a keeper may say "not doing" / "back to backlog" with two taps
 * (MoveRow) -- render asks the Queen's door with its own token. The row stays
 * dark until the door is deployed (MOVE_DOOR_EXISTS) and render says so.
 */
export function CardChat({
  card,
  onClose,
  onResolved,
  moveDoor,
}: {
  card: OpenCard
  onClose: () => void
  /**
   * The phone stand only (`tri shot card-chat-move`): look at the move row
   * before the spec says the Queen's door exists. The app never passes it.
   */
  moveDoor?: boolean
  /**
   * The server named the card: the full key for a bare `#5382` (history
   * `thread`) and what the board calls it (history `card`).
   */
  onResolved?: (card: OpenCard) => void
}) {
  const { t } = useLanguage()
  const [detent, setDetent] = useState<Detent>(CARD_SHEET.openDetent)
  const thread = taskMessagesAtomFor(card.task)
  const [messages, setMessages] = useAtom(thread)
  const busyThreads = useAtomValue(agentBusyThreadsAtom)
  const key = threadKeyOf({ task: card.task })
  const busy = busyThreads.includes(key)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(true)
  // A board title runs to TITLE_MAX; two lines until the thumb asks for all.
  const [titleOpen, setTitleOpen] = useState(false)
  const logRef = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState<CardStatus | null>(null)
  // v7: the card's two faces -- the conversation and the bee at work. Until
  // the person picks one, a card a bee is on opens on the bee (S20).
  const [picked, setPicked] = useState<'chat' | 'bee' | null>(null)
  const [beeSeen, setBeeSeen] = useState(beeFirst(card))
  const face = picked ?? (beeSeen ? 'bee' : 'chat')
  const beeWork = useBeeWork(card.task, card.repo ?? '', face === 'bee')
  const beeRunning = beeWork.kind === 'bee' && beeWork.bee.running
  useEffect(() => {
    setPicked(null)
    setBeeSeen(beeFirst(card))
    // A new card starts on its own face; the column alone is not a new card.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card.task])
  useEffect(() => {
    if (beeRunning && SPEC.BEE_FACE_FIRST_RUNNING) setBeeSeen(true)
  }, [beeRunning])
  // A log is read by its height: at HALF it is two lines (tri shot
  // card-chat-bee, 03.10), so turning to the bee takes the sheet to FULL.
  useEffect(() => {
    if (face === 'bee') setDetent(SPEC.BEE_FACE_DETENT as Detent)
  }, [face])

  // The task's work: the server's one read when it has a token, else this
  // client's own read of GitHub's public API.
  useEffect(() => {
    let alive = true
    setStatus(null)
    if (!card.repo) return
    const q = new URLSearchParams({
      repo: card.repo,
      n: String(card.number),
    })
    readCardStatus(card.repo, card.number, {
      door: () =>
        fetch(`${API_BASE}${CARD_SHEET.statusDoor}?${q}`, {
          headers: authHeaders(),
        }),
    }).then(s => alive && setStatus(s))
    return () => {
      alive = false
    }
  }, [card.repo, card.number])

  // The server's thread: read when the card opens, and again whenever the
  // live stream says a turn was written. Silent on failure: the local copy
  // is shown and writing is never blocked by an unreachable history.
  const lastId = useRef(0)
  const [heard, setHeard] = useState(false)
  const readHistory = useRef<() => Promise<void>>(async () => undefined)
  readHistory.current = async () => {
    const q = new URLSearchParams({
      limit: String(CARD_SHEET.historyLimit),
      [CARD_SHEET.field]: card.task,
    })
    const body = await fetch(`${API_BASE}${CARD_SHEET.historyDoor}?${q}`, {
      headers: authHeaders(),
    })
      .then(r => (r.ok ? r.json() : null))
      .catch(() => null)
    if (!body) return
    lastId.current = Math.max(lastId.current, lastIdOf(body))
    const server = turnsFromResponse(body)
    setMessages(local =>
      shouldAdoptHistory({ server, local, busy: isAgentBusy(key) })
        ? adoptHistory(server)
        : local
    )
    const resolved = cardFromHistory(body, card)
    if (resolved) onResolved?.(resolved)
  }

  useEffect(() => {
    let alive = true
    lastId.current = 0
    setLoading(true)
    setHeard(false)
    readHistory.current().finally(() => {
      if (!alive) return
      setLoading(false)
      setHeard(true)
    })
    return () => {
      alive = false
    }
    // One read per card; `readHistory` follows `card.task`.
  }, [card.task])

  // Live: after the first read, listen for turns newer than it (LIVE_AFTER_ID).
  // A turn that lands while this sheet's own answer streams waits for it, so
  // the stream never fights the read.
  const pending = useRef(false)
  const [work, setWork] = useState<Work | null>(null)
  // Silence for WORK_IDLE_S drops the line (work_shown): each event restarts it.
  useEffect(() => {
    if (!work) return
    const quiet = setTimeout(() => setWork(null), SPEC.WORK_IDLE_S * 1000)
    return () => clearTimeout(quiet)
  }, [work])
  useEffect(() => {
    if (!heard) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const stop = subscribeThread({
      base: API_BASE,
      task: card.task,
      after: lastId.current,
      headers: () => authHeaders(),
      // v6: what an agent is doing in this task right now, by name only.
      onWork: w => setWork(workShown(w.kind, 0) ? w : null),
      onTurn: () => {
        if (isAgentBusy(key)) {
          pending.current = true
          return
        }
        clearTimeout(timer)
        timer = setTimeout(() => void readHistory.current(), 300)
      },
    })
    return () => {
      clearTimeout(timer)
      stop()
      setWork(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heard, card.task])
  useEffect(() => {
    if (busy || !pending.current) return
    pending.current = false
    void readHistory.current()
  }, [busy])

  // Newest turn in view, as a chat does.
  useEffect(() => {
    const el = logRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, detent])

  // Telegram's own Back steps the sheet down one height, then closes it.
  useEffect(() => {
    const back = (
      window as unknown as {
        Telegram?: {
          WebApp?: {
            BackButton?: {
              show: () => void
              hide: () => void
              onClick: (f: () => void) => void
              offClick: (f: () => void) => void
            }
          }
        }
      }
    ).Telegram?.WebApp?.BackButton
    if (!back) return
    const on = () => {
      if (detent === 'full') setDetent('half')
      else onClose()
    }
    back.show()
    back.onClick(on)
    return () => {
      back.offClick(on)
      back.hide()
    }
  }, [detent, onClose])

  const send = (text: string) => {
    const trimmed = text.trim()
    if (!trimmed) return
    sendOrQueue(trimmed, [], { task: card.task })
    setInput('')
    // The answer lands in the chat: show it there (SEND_SHOWS_CHAT).
    if (SPEC.SEND_SHOWS_CHAT) setPicked('chat')
  }

  const title =
    card.title && card.title !== `#${card.number}`
      ? card.title
      : t('cardChat.untitled', { n: card.number })
  const issue = card.repo
    ? `https://github.com/${card.repo}/issues/${card.number}`
    : null
  let lastAnswer = -1
  messages.forEach((m, i) => {
    if (m.role === 'assistant') lastAnswer = i
  })
  const cardsOf = (text: string, idx: number) => {
    const { cards } = parseCards(text)
    if (cards.length === 0) return null
    const later = messages
      .slice(idx + 1)
      .filter(x => x.role === 'user')
      .map(x => x.text || '')
    return (
      <AgentCards
        cards={cards}
        states={cardStates(cards, later)}
        actionable={idx === lastAnswer && !busy}
        onAnswer={(chosen, approve) => send(answerFor(chosen, approve))}
      />
    )
  }
  const starters = [
    t('cardChat.starter.state'),
    t('cardChat.starter.continue'),
    t('cardChat.starter.lacks'),
  ]
  // The agent at work (v6). While this sheet's own answer streams, its bubble
  // already says "thinking"/the words, so only a tool is worth a line then.
  const workSaid =
    !work || (busy && work.kind !== SPEC.WORK_TOOL)
      ? ''
      : work.kind === SPEC.WORK_THINKING
        ? t('cardChat.work.thinking')
        : work.kind === SPEC.WORK_WRITING
          ? t('cardChat.work.writing')
          : work.name
            ? t('cardChat.work.tool', { name: work.name })
            : t('cardChat.work.toolUnnamed')

  return (
    <DetentSheet
      detent={detent}
      onDetent={d => setDetent(d)}
      label={t('cardChat.label', { n: card.number })}
      className="card-chat-sheet"
      // The body says the number and the whole title; the handle need not.
      compactHandle
      peek={
        <div className="card-chat__peek">
          <span className="card-chat__no">#{card.number}</span>
          <span className="card-chat__title">{title}</span>
          {busy && (
            <span className="card-chat__busy">{t('cardChat.busy')}</span>
          )}
          {!busy && beeRunning && (
            <span className="card-chat__bee-peek">
              <span className="card-chat__tab-live" aria-hidden="true" />
              {t('cardChat.bee.running')}
            </span>
          )}
        </div>
      }
    >
      <div className="card-chat" role="dialog" aria-label={title}>
        <header className="card-chat__head">
          <div className="card-chat__meta">
            <span className="card-chat__no">#{card.number}</span>
            {card.column && (
              <span
                className="card-chat__column"
                title={t('cardChat.verdict')}
                data-column={card.column}
              >
                {columnCode(card.column) === SPEC.MOVE_NONE
                  ? card.column
                  : t(`cardChat.col.${card.column}`)}
              </span>
            )}
            {card.repo && (
              // The owner is every card's (TASK_OWNER); the name is the news.
              <span className="card-chat__repo" title={card.repo}>
                {card.repo.split('/').pop()}
              </span>
            )}
          </div>
          {issue && (
            <KitAnchor
              role="link"
              own
              className="card-chat__github"
              href={issue}
              target="_blank"
              rel="noreferrer noopener"
            >
              GitHub ↗
            </KitAnchor>
          )}
          <KitButton
            role="round"
            own
            className="card-chat__close"
            onClick={onClose}
            aria-label={t('cardChat.close')}
          >
            ×
          </KitButton>
        </header>
        <KitButton
          role="bare"
          own
          className={`card-chat__heading${titleOpen ? ' card-chat__heading--open' : ''}`}
          aria-expanded={titleOpen}
          onClick={() => setTitleOpen(o => !o)}
        >
          {title}
        </KitButton>
        {card.repo && (
          <WorkStrip
            status={status}
            issue={issue}
            label={t('cardChat.status.label')}
          />
        )}
        <MoveRow
          key={card.task}
          card={card}
          doorExists={moveDoor}
          onMoved={c => onResolved?.(c)}
        />
        <div
          className="card-chat__tabs"
          role="tablist"
          aria-label={t('cardChat.tab.label')}
        >
          <KitButton
            role="tab"
            own
            aria="tab"
            id="card-chat-tab-chat"
            aria-controls="card-chat-face"
            aria-selected={face === 'chat'}
            className="card-chat__tab"
            onClick={() => setPicked('chat')}
          >
            {t('cardChat.tab.chat')}
            {messages.length > 0 && (
              <span className="card-chat__tab-count">{messages.length}</span>
            )}
          </KitButton>
          <KitButton
            role="tab"
            own
            aria="tab"
            id="card-chat-tab-bee"
            aria-controls="card-chat-face"
            aria-selected={face === 'bee'}
            className="card-chat__tab"
            onClick={() => setPicked('bee')}
          >
            {beeRunning && (
              <span className="card-chat__tab-live" aria-hidden="true" />
            )}
            {t('cardChat.tab.bee')}
            {beeWork.kind === 'bee' && toolCount(beeWork.rows) > 0 && (
              <span className="card-chat__tab-count">
                {toolCount(beeWork.rows)}
              </span>
            )}
          </KitButton>
        </div>
        {face === 'bee' ? (
          <div
            id="card-chat-face"
            role="tabpanel"
            aria-labelledby="card-chat-tab-bee"
            className="card-chat__face"
          >
            <BeeLog work={beeWork} />
          </div>
        ) : (
          <div
            id="card-chat-face"
            role="tabpanel"
            aria-labelledby="card-chat-tab-chat"
            className="card-chat__face"
          >
            <div
              className="card-chat__log"
              ref={logRef}
              role="log"
              aria-live="polite"
            >
              {messages.length === 0 && (
                <div className="card-chat__empty">
                  <p>{loading ? t('cardChat.loading') : t('cardChat.empty')}</p>
                  {!loading && (
                    <div className="card-chat__starters">
                      {starters.map(s => (
                        <KitButton
                          own
                          key={s}
                          className="card-chat__starter"
                          onClick={() => send(s)}
                        >
                          {s}
                        </KitButton>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {messages.map((m, idx) => {
                const assistant = m.role === 'assistant'
                // The markers are the agent's proposals; the bubble shows words.
                const text = assistant ? parseCards(m.text || '').text : m.text
                return (
                  <div key={m.id} className="card-chat__turn">
                    <div className={`card-chat__msg card-chat__msg--${m.role}`}>
                      {m.surface === 'agent' && assistant && (
                        <span className="card-chat__via">
                          {t('cardChat.viaA2A')}
                        </span>
                      )}
                      {text ||
                        (assistant && busy ? t('cardChat.thinking') : '')}
                    </div>
                    {assistant && m.text && cardsOf(m.text, idx)}
                  </div>
                )
              })}
              {workSaid && (
                <p className="card-chat__doing" role="status">
                  <span className="card-chat__doing-dot" aria-hidden="true" />
                  {workSaid}
                </p>
              )}
            </div>
          </div>
        )}
        <form
          className="card-chat__composer"
          onSubmit={e => {
            e.preventDefault()
            send(input)
          }}
        >
          <KitArea
            own
            className="card-chat__input"
            value={input}
            rows={1}
            placeholder={t('cardChat.placeholder')}
            aria-label={t('cardChat.placeholder')}
            onFocus={() => setDetent('full')}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                send(input)
              }
            }}
          />
          {busy ? (
            <KitButton
              role="round"
              own
              className="card-chat__send card-chat__send--stop"
              onClick={() => stopAgent(key)}
              aria-label={t('cardChat.stop')}
            >
              ■
            </KitButton>
          ) : (
            <KitButton
              role="primary"
              own
              type="submit"
              className="card-chat__send"
              disabled={!input.trim()}
              aria-label={t('cardChat.send')}
            >
              ↑
            </KitButton>
          )}
        </form>
      </div>
    </DetentSheet>
  )
}

/** A card a bee is on opens on its bee (BEE_FACE_FIRST_RUNNING). */
function beeFirst(card: OpenCard): boolean {
  return (
    SPEC.BEE_FACE_FIRST_RUNNING && columnCode(card.column) === SPEC.COL_RUNNING
  )
}

/**
 * The pull requests that name the issue, one short row the thumb can
 * scroll; each chip is a way out to GitHub (GITHUB_IS_SECONDARY), never an
 * action. A read that did not happen says so and, if GitHub said, when.
 */
/**
 * "Not doing" / "back to backlog", two taps, a keeper only (spec v5, S16).
 * Asks render whether to show itself only once the door is deployed; the
 * first tap arms for MOVE_ARM_S, the second sends; the Queen's reason is
 * shown either way.
 */
function MoveRow({
  card,
  doorExists,
  onMoved,
}: {
  card: OpenCard
  doorExists?: boolean
  onMoved: (card: OpenCard) => void
}) {
  const { t } = useLanguage()
  const [offered, setOffered] = useState(false)
  const [armed, setArmed] = useState(false)
  const [sending, setSending] = useState(false)
  const [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null)
  const target = moveChoice(columnCode(card.column))

  // Keyed by the task where it is mounted, so a new card starts clean.
  useEffect(() => {
    let alive = true
    readMoveOffer(API_BASE, authHeaders(), undefined, doorExists).then(
      o => alive && setOffered(o)
    )
    return () => {
      alive = false
    }
    // Mount-only: the stand's flag does not change under a card.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!armed) return
    const off = setTimeout(() => setArmed(false), SPEC.MOVE_ARM_S * 1000)
    return () => clearTimeout(off)
  }, [armed])

  if (!offered || target === SPEC.MOVE_NONE || !card.column) return null
  const to = COLUMN_NAMES[target]
  const label = t(`cardChat.move.${to}`)

  const tap = async () => {
    if (!armed) {
      setArmed(true)
      setSaid(null)
      return
    }
    setArmed(false)
    setSending(true)
    const answer = await requestMove(API_BASE, authHeaders(), {
      number: card.number,
      from: card.column!,
      to,
    })
    setSending(false)
    setSaid({
      ok: answer.moved,
      text: answer.reason || t('cardChat.move.failed'),
    })
    if (answer.moved) onMoved({ ...card, column: answer.column ?? to })
  }

  return (
    <div className="card-chat__move">
      <KitButton
        role="chip"
        own
        className="card-chat__move-btn"
        on={armed}
        disabled={sending}
        onClick={tap}
      >
        {sending
          ? t('cardChat.move.sending')
          : armed
            ? t('cardChat.move.confirm', { label })
            : label}
      </KitButton>
      {said && (
        <span
          className={`card-chat__move-said${said.ok ? '' : ' card-chat__move-said--no'}`}
          role="status"
        >
          {said.text}
        </span>
      )}
    </div>
  )
}

function WorkStrip({
  status,
  issue,
  label,
}: {
  status: CardStatus | null
  issue: string | null
  label: string
}) {
  const { t } = useLanguage()
  let body: ReactNode
  if (status === null)
    body = (
      <span className="card-chat__work-note">
        {t('cardChat.status.reading')}
      </span>
    )
  else if (status.kind === 'unmeasured')
    body = (
      <span
        className="card-chat__work-note card-chat__work-note--unmeasured"
        data-retry-at={status.retryAt ?? undefined}
      >
        {status.retryAt
          ? t('cardChat.status.retryAt', {
              time: new Date(status.retryAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              }),
            })
          : t('cardChat.status.unmeasured')}
      </span>
    )
  else if (status.kind === 'none')
    body = (
      <span className="card-chat__work-note">{t('cardChat.status.none')}</span>
    )
  else
    body = (
      <>
        {status.prs.map(p => {
          const state = p.state === 'open' && p.draft ? 'draft' : p.state
          const checks = p.state === 'open' ? (p.checks ?? 'unknown') : null
          return (
            <KitAnchor
              own
              key={`${p.repo}#${p.number}`}
              className={`card-chat__pr card-chat__pr--${state}`}
              href={p.url}
              target="_blank"
              rel="noreferrer noopener"
              title={p.title}
            >
              <span className="card-chat__pr-no">
                {p.repo.split('/').pop()}#{p.number}
              </span>
              <span className="card-chat__pr-state">
                {t(`cardChat.pr.${state}`)}
              </span>
              {checks && (
                <span
                  className={`card-chat__checks card-chat__checks--${checks}`}
                  aria-label={t(`cardChat.checks.${checks}`)}
                  title={t(`cardChat.checks.${checks}`)}
                />
              )}
            </KitAnchor>
          )
        })}
        {(status.more > 0 || status.partial) && issue && (
          <KitAnchor
            own
            className="card-chat__pr card-chat__pr--more"
            href={issue}
            target="_blank"
            rel="noreferrer noopener"
          >
            {!status.partial
              ? t('cardChat.status.more', { n: status.more })
              : status.more > 0
                ? t('cardChat.status.moreAtLeast', { n: status.more })
                : t('cardChat.status.moreUnread')}
          </KitAnchor>
        )}
      </>
    )
  return (
    <section className="card-chat__work" aria-label={label} aria-live="polite">
      {body}
    </section>
  )
}
