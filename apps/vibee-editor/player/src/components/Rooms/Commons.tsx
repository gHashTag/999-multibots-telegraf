import { useCallback, useEffect, useRef, useState } from 'react'
import { KitButton, KitInput } from '@/components/Kit/controls'
import {
  pressCommons,
  readCommon,
  sayLanded,
  seeCommons,
  type CommonPress,
} from '@/lib/commons'
import { documentFor } from '@/lib/roomProject'
import type { Lang } from '@/lib/studio'
import type {
  CommonKind,
  CommonRow,
  CommonWork,
} from '../../../../packages/vibee-atoms/src/room-commons'
import { roomCopy } from './copy'

/**
 * ONE SHELF OF THE COMMON LIBRARY in the sidebar of a chat
 * (automation/room-commons.t27): what people shared, the most taken first. A
 * work is looked at in a sealed frame and taken as a copy into the project.
 */
export function Commons({
  lang,
  room,
  kind,
}: {
  lang: Lang
  room: string | null
  kind: CommonKind
}) {
  const { commons: c, parts } = roomCopy(lang)
  const [rows, setRows] = useState<CommonRow[] | null>(null)
  const [said, setSaid] = useState('')
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [work, setWork] = useState<CommonWork | null>(null)
  const alive = useRef(true)

  const load = useCallback(async () => {
    const a = await seeCommons(kind)
    if (!alive.current) return
    setRows(typeof a === 'string' ? [] : a.rows)
    if (typeof a === 'string') setSaid(c.errors.other)
  }, [kind, c])
  useEffect(() => {
    alive.current = true
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fills state when the fetch resolves
    void load()
    return () => {
      alive.current = false
    }
  }, [load])

  const press = async (body: CommonPress, done: string) => {
    if (!room || busy) return false
    setBusy(true)
    const a = await pressCommons(room, body)
    if (!alive.current) return false
    setBusy(false)
    if (typeof a === 'string') {
      setSaid(c.errors[a] ?? c.errors.other)
      return false
    }
    setSaid(a.path ? c.landed(a.path) : done)
    if (a.path) sayLanded(a.path)
    await load()
    return true
  }
  const look = async (n: number) => {
    const a = await readCommon(kind, n)
    if (!alive.current) return
    if (typeof a === 'string') setSaid(c.errors[a] ?? c.errors.other)
    else setWork(a.work)
  }
  const take = (n: number) => press({ do: 'take', kind, n }, '')

  if (!rows) return <p className="chat-parts__note">{parts.loading}</p>
  const wanted = query.trim().toLowerCase()
  const shown = rows.filter(r =>
    `${r.name} ${r.note} ${r.by}`.toLowerCase().includes(wanted)
  )
  return (
    <div className="chat-parts__body">
      <p className="chat-parts__note" role="status">
        {said || (room ? c.hint[kind] : c.openRoom)}
      </p>
      {rows.length > 8 ? (
        <KitInput
          own
          className="chat-parts__field"
          value={query}
          aria-label={parts.find}
          placeholder={parts.find}
          onChange={e => setQuery(e.target.value)}
        />
      ) : null}
      {rows.length ? null : <p className="chat-parts__note">{c.empty}</p>}
      <ul>
        {shown.map(r => (
          <li key={r.n} className="chat-parts__row">
            <b>{r.name}</b>
            <small>
              {c.by(r.by)}
              {r.taken ? ` · ${c.taken(r.taken)}` : ''}
            </small>
            {r.note ? <p>{r.note}</p> : null}
            {r.from ? <small>{c.from(r.from.name, r.from.by)}</small> : null}
            <div className="chat-parts__do">
              <KitButton
                aria-label={`${c.look}: ${r.name}`}
                onClick={() => void look(r.n)}
              >
                {c.look}
              </KitButton>
              {room ? (
                <KitButton
                  disabled={busy}
                  aria-label={`${c.take}: ${r.name}`}
                  onClick={() => void take(r.n)}
                >
                  {c.take}
                </KitButton>
              ) : null}
              {room && r.mine ? (
                <KitButton
                  disabled={busy}
                  aria-label={`${c.takeBack}: ${r.name}`}
                  onClick={() => {
                    if (window.confirm(c.takeBackSure(r.name)))
                      void press({ do: 'withdraw', kind, n: r.n }, '')
                  }}
                >
                  {c.takeBack}
                </KitButton>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
      {kind === 'crons' && room ? (
        <NewCron
          lang={lang}
          busy={busy}
          onShare={(name, text) =>
            press({ do: 'share', kind, name, note: '', text }, c.shared)
          }
        />
      ) : null}
      {work ? (
        <Look
          lang={lang}
          work={work}
          page={kind === 'screens'}
          onClose={() => setWork(null)}
          onTake={
            room
              ? () => {
                  void take(work.n)
                  setWork(null)
                }
              : undefined
          }
        />
      ) : null}
    </div>
  )
}

/** A time and a task, in two fields: the recipe of a cron. */
function NewCron({
  lang,
  busy,
  onShare,
}: {
  lang: Lang
  busy: boolean
  onShare: (name: string, text: string) => Promise<boolean>
}) {
  const c = roomCopy(lang).commons
  const [when, setWhen] = useState('')
  const [what, setWhat] = useState('')
  const time = when.trim().replace(/\s+/g, ' ')
  const ready = /^([\d*/,-]+ ){4}[\d*/,-]+$/.test(time) && what.trim()
  return (
    <div className="chat-parts__row">
      <b>{c.newCron}</b>
      <KitInput
        own
        className="chat-parts__field"
        value={when}
        aria-label={c.cronWhen}
        placeholder={c.cronWhen}
        onChange={e => setWhen(e.target.value)}
      />
      <small>{c.cronNote}</small>
      <KitInput
        own
        className="chat-parts__field"
        value={what}
        aria-label={c.cronWhat}
        placeholder={c.cronWhat}
        onChange={e => setWhat(e.target.value)}
      />
      <div className="chat-parts__do">
        <KitButton
          disabled={busy || !ready}
          onClick={() =>
            void onShare(
              what.trim(),
              JSON.stringify({ at: time, task: what.trim() }, null, 2)
            ).then(ok => {
              if (!ok) return
              setWhen('')
              setWhat('')
            })
          }
        >
          {c.shareTo}
        </KitButton>
      </div>
    </div>
  )
}

function Look({
  lang,
  work,
  page,
  onClose,
  onTake,
}: {
  lang: Lang
  work: CommonWork
  /** A screen is opened, everything else is read. */
  page: boolean
  onClose: () => void
  onTake?: () => void
}) {
  const c = roomCopy(lang).commons
  const box = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    box.current?.showModal?.()
  }, [])
  return (
    <dialog
      ref={box}
      className="commons-look"
      aria-label={work.name}
      onClose={onClose}
      onClick={e => {
        if (e.target === box.current) onClose()
      }}
    >
      <div>
        <header>
          <b>{work.name}</b>
          {onTake ? (
            <KitButton role="primary" onClick={onTake}>
              {c.take}
            </KitButton>
          ) : null}
          <KitButton onClick={onClose}>{c.close}</KitButton>
        </header>
        {page ? (
          <iframe
            title={work.name}
            srcDoc={documentFor({
              entry: 'index.html',
              files: { 'index.html': work.text },
            })}
            sandbox="allow-scripts"
            referrerPolicy="no-referrer"
          />
        ) : (
          <pre>{work.text}</pre>
        )}
      </div>
    </dialog>
  )
}
