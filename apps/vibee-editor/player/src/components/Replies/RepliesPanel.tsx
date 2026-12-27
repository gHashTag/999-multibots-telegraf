/**
 * ANSWERS TO CLIENTS THAT WAIT FOR A PRESS (automation/reply-desk.t27): who
 * wrote, the words, and a presentation about their own case. The owner reads,
 * changes and sends; nothing goes out by itself.
 */
import { useCallback, useEffect, useState } from 'react'
import { AgStateDot, AgStatusLine } from '@/components/Kit/agent'
import { KitArea, KitButton, KitCard } from '@/components/Kit/controls'
import { PLAYER, board } from '@/lib/film'
import {
  coverOf,
  deckOf,
  doReply,
  seeReplies,
  type ReplyDraft,
  type ReplyView,
  type Shown,
} from '@/lib/replies'
import type { Lang } from '@/lib/studio'
import {
  REPLY_MAX,
  SIZE,
} from '../../../../packages/vibee-atoms/src/reply-desk'
import { repliesCopy, type RepliesCopy } from './copy'
import './Replies.css'

const AGAIN_MS = 60_000 // t27-plumbing: how often the panel asks for new drafts
const TALK = 6 // t27-plumbing: how many last lines of the talk are shown
const PREVIEW = 260 // t27-plumbing: the width of the preview in pixels

function Draft({
  x,
  c,
  act,
  busy,
}: {
  x: ReplyDraft
  c: RepliesCopy
  act: (body: Record<string, unknown>) => Promise<boolean>
  busy: boolean
}) {
  const [text, setText] = useState(x.reply)
  const [shown, setShown] = useState<Shown | null>(null)
  const [drawing, setDrawing] = useState(true)
  const [wish, setWish] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  useEffect(() => {
    let live = true
    void deckOf(x, s => live && setShown(s))
      .catch(() => undefined) // The simple pictures stay.
      .finally(() => live && setDrawing(false))
    return () => {
      live = false
    }
  }, [x])

  const [w, h] = SIZE.split('x').map(Number)
  const b = board({ w, h })
  const send = async () => {
    if (!shown) return
    setSending(true)
    const picture = await coverOf(shown, () => undefined).catch(() => null)
    await act({ do: 'send', id: x.id, text, deck: shown.code, picture })
    setSending(false)
  }
  return (
    <div className="reply-open">
      <ol className="reply-talk">
        {x.lines.slice(-TALK).map((l, i) => (
          <li key={i} className={l.out ? 'is-mine' : undefined}>
            <small>{l.out ? c.me : c.them}</small>
            {l.text}
          </li>
        ))}
      </ol>
      <div className="reply-two">
        <div
          className="reply-deck"
          style={{ width: PREVIEW, height: (PREVIEW * h) / w }}
        >
          {shown ? (
            <iframe
              key={shown.code}
              src={`${PLAYER}?size=${SIZE}#${shown.code}`}
              title={x.title}
              tabIndex={-1}
              style={{
                width: b.w,
                height: b.h,
                transform: `scale(${PREVIEW / b.w})`,
              }}
            />
          ) : null}
        </div>
        <KitArea
          value={text}
          rows={9}
          maxLength={REPLY_MAX}
          aria-label={c.text}
          onChange={e => setText(e.target.value)}
        />
      </div>
      {drawing ? <AgStatusLine compact action={c.drawing} /> : null}
      {sending ? (
        <AgStatusLine compact action={c.sending} />
      ) : wish === null ? (
        <div className="studio-row">
          <KitButton
            role="primary"
            disabled={busy || !shown || !text.trim()}
            onClick={() => void send()}
          >
            {c.send}
          </KitButton>
          <KitButton disabled={busy} onClick={() => setWish('')}>
            {c.again}
          </KitButton>
          <KitButton
            disabled={busy}
            onClick={() => void act({ do: 'skip', id: x.id })}
          >
            {c.skip}
          </KitButton>
        </div>
      ) : (
        <>
          <KitArea
            value={wish}
            rows={2}
            maxLength={500}
            placeholder={c.wish}
            aria-label={c.wish}
            onChange={e => setWish(e.target.value)}
          />
          <div className="studio-row">
            <KitButton
              role="primary"
              disabled={busy}
              onClick={() =>
                void act({ do: 'again', id: x.id, wish }).then(
                  ok => ok && setWish(null)
                )
              }
            >
              {c.again}
            </KitButton>
          </div>
        </>
      )}
      {x.note ? (
        <p className="studio-note">{c.errors[x.note] ?? x.note}</p>
      ) : null}
    </div>
  )
}

/** A draft that did not change stays the same object: its slides are not drawn again. */
const settled = (was: ReplyView | null, now: ReplyView): ReplyView => ({
  ...now,
  drafts: now.drafts.map(x => {
    const old = was?.drafts.find(o => o.id === x.id)
    return old && JSON.stringify(old) === JSON.stringify(x) ? old : x
  }),
})

export function RepliesPanel({ lang }: { lang: Lang }) {
  const c = repliesCopy(lang)
  const [view, setView] = useState<ReplyView | null>(null)
  const [open, setOpen] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const look = useCallback(
    () =>
      seeReplies().then(
        a => setView(was => settled(was, a)),
        () => undefined // Not for this person.
      ),
    []
  )
  useEffect(() => {
    void look()
    const t = window.setInterval(() => void look(), AGAIN_MS)
    return () => window.clearInterval(t)
  }, [look])

  const act = async (body: Record<string, unknown>) => {
    setBusy(true)
    setError('')
    try {
      const a = await doReply(body)
      setView(was => settled(was, a))
      if (!a.ok) setError(a.error ?? 'other')
      return a.ok
    } catch (e) {
      setError(String((e as { code?: string }).code ?? 'other'))
      return false
    } finally {
      setBusy(false)
    }
  }
  if (!view) return null
  const said = error || (view.on ? (view.error ?? '') : '')
  return (
    <KitCard className="studio-card replies" data-testid="replies-panel">
      <header className="run-head">
        <b>{c.title}</b>
        <span className="run-state" role="status">
          <AgStateDot state={view.on ? 'ongoing' : 'idle'} />
        </span>
      </header>
      <p className="studio-note">{view.on ? c.works : c.offer}</p>
      <ol className="promo-list">
        {view.drafts.map(x => (
          <li key={x.id} className="promo-item">
            <button
              type="button"
              aria-expanded={open === x.id}
              onClick={() => setOpen(o => (o === x.id ? null : x.id))}
            >
              <AgStateDot state={x.state === 'failed' ? 'error' : 'idle'} />
              <span className="promo-kind">{x.name}</span>
              <b>{x.title}</b>
            </button>
            {open === x.id ? (
              <Draft
                key={`${x.id} ${x.reply}`}
                x={x}
                c={c}
                act={act}
                busy={busy}
              />
            ) : null}
          </li>
        ))}
        {view.went.map(x => (
          <li key={x.id} className="promo-item reply-went">
            <AgStateDot state="done" />
            <span className="promo-kind">{x.name}</span>
            <b>{x.title}</b>
            <span className="promo-count">{c.opens(x.opens)}</span>
          </li>
        ))}
      </ol>
      {view.on && !view.drafts.length && !said ? (
        <p className="studio-note">{c.none}</p>
      ) : null}
      {busy && open === null ? (
        <AgStatusLine compact action={c.looking} />
      ) : null}
      {said ? (
        <p className="studio-note" role="status">
          {c.errors[said] ??
            (/session has expired|is not connected/i.test(said)
              ? c.reconnect
              : c.other)}
        </p>
      ) : null}
      <div className="studio-row">
        {view.on ? (
          <>
            <KitButton disabled={busy} onClick={() => void act({ do: 'look' })}>
              {c.look}
            </KitButton>
            <KitButton disabled={busy} onClick={() => void act({ do: 'stop' })}>
              {c.stop}
            </KitButton>
          </>
        ) : (
          <KitButton
            role="primary"
            disabled={busy}
            onClick={() => void act({ do: 'start' })}
          >
            {c.start}
          </KitButton>
        )}
      </div>
    </KitCard>
  )
}
