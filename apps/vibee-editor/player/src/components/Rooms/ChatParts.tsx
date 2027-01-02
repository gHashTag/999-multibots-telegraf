import { useCallback, useEffect, useRef, useState } from 'react'
import { KitButton, KitInput } from '@/components/Kit/controls'
import { pressPart, seeParts, type PartsSeen } from '@/lib/rooms'
import type { Lang } from '@/lib/studio'
import {
  PART_IDS,
  type PartId,
  type PartRow,
} from '../../../../packages/vibee-atoms/src/room-parts'
import { roomCopy } from './copy'
import './ChatParts.css'

/**
 * SKILLS, CRONS, AGENTS, FUNCTIONS, TOOLS, PROVIDERS in the sidebar of a chat
 * (automation/room-parts.t27). A section is read when it is opened. In a team
 * chat its owner connects a row and Builder has it from the next message; the
 * server decides who may, this only draws the answer.
 */
export function ChatParts({ lang, room }: { lang: Lang; room: string | null }) {
  const c = roomCopy(lang).parts
  const [open, setOpen] = useState<PartId | null>(null)
  return (
    <section className="chat-parts" aria-label={c.title}>
      <p className="conv-rail__day">{c.title}</p>
      {PART_IDS.map(part => (
        <div key={part}>
          <KitButton
            role="bare"
            own
            className="chat-parts__head"
            aria-expanded={open === part}
            aria-pressed={undefined}
            onClick={() => setOpen(open === part ? null : part)}
          >
            <span>{c.names[part]}</span>
            <span aria-hidden="true">{open === part ? '−' : '+'}</span>
          </KitButton>
          {open === part ? (
            <Section lang={lang} room={room} part={part} />
          ) : null}
        </div>
      ))}
    </section>
  )
}

function Section({
  lang,
  room,
  part,
}: {
  lang: Lang
  room: string | null
  part: PartId
}) {
  const c = roomCopy(lang).parts
  const [seen, setSeen] = useState<PartsSeen | null>(null)
  const [said, setSaid] = useState('')
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const alive = useRef(true)
  const fail = (code: string) => setSaid(c.errors[code] ?? c.errors.other)

  const load = useCallback(async () => {
    const a = await seeParts(room, part, lang)
    if (!alive.current) return
    if (typeof a === 'string') {
      setSeen({ rows: [] })
      fail(a)
    } else setSeen(a)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, part, lang])
  useEffect(() => {
    alive.current = true
    void load()
    return () => {
      alive.current = false
    }
  }, [load])

  const press = async (
    what: 'attach' | 'detach' | 'run',
    row: PartRow,
    name?: string
  ) => {
    if (!room || busy) return
    if (what === 'run' && !window.confirm(c.runSure(row.name))) return
    setBusy(true)
    setSaid('')
    const a = await pressPart(room, { do: what, part, id: row.id, name })
    if (!alive.current) return
    setBusy(false)
    if (typeof a === 'string') return fail(a)
    if (what === 'run') return setSaid(c.started(row.name))
    await load()
  }

  if (!seen) return <p className="chat-parts__note">{c.loading}</p>
  const rows = seen.rows ?? []
  const wanted = query.trim().toLowerCase()
  const shown = rows
    .filter(r => `${r.name} ${r.note}`.toLowerCase().includes(wanted))
    .sort(
      (a, b) =>
        Number(b.attached ?? false) - Number(a.attached ?? false) ||
        Number(b.fits) - Number(a.fits)
    )
  const hint = !rows.length
    ? said || c.none
    : said || (!room ? c.openTeam : seen.chooses ? '' : c.onlySee)
  return (
    <div className="chat-parts__body">
      {hint ? (
        <p className="chat-parts__note" role="status">
          {hint}
        </p>
      ) : null}
      {rows.length > 8 ? (
        <KitInput
          own
          className="chat-parts__field"
          value={query}
          aria-label={c.find}
          placeholder={c.find}
          onChange={e => setQuery(e.target.value)}
        />
      ) : null}
      <ul>
        {shown.map(row => (
          <Row
            key={row.id}
            row={row}
            lang={lang}
            named={part === 'agents'}
            down={part === 'providers'}
            chooses={Boolean(room && seen.chooses)}
            own={
              seen.attached?.find(a => a.part === part && a.id === row.id)?.name
            }
            busy={busy}
            onPress={(what, name) => void press(what, row, name)}
          />
        ))}
      </ul>
    </div>
  )
}

function Row({
  row,
  lang,
  named,
  down,
  chooses,
  own,
  busy,
  onPress,
}: {
  row: PartRow
  lang: Lang
  /** An agent gets the client's own name. */
  named: boolean
  /** A provider that does not answer says so itself. */
  down: boolean
  chooses: boolean
  own?: string
  busy: boolean
  onPress: (what: 'attach' | 'detach' | 'run', name?: string) => void
}) {
  const c = roomCopy(lang).parts
  const [name, setName] = useState('')
  return (
    <li className="chat-parts__row" data-attached={row.attached || undefined}>
      <b>{own ?? row.name}</b>
      {row.attached ? <small>{c.attached}</small> : null}
      {row.note ? <p>{row.note}</p> : null}
      {chooses && !row.fits && !row.attached && !down ? (
        <small>{c.notFit}</small>
      ) : null}
      {chooses && named && row.fits && !row.attached ? (
        <KitInput
          own
          className="chat-parts__field"
          value={name}
          aria-label={c.ownName}
          placeholder={c.ownName}
          onChange={e => setName(e.target.value)}
        />
      ) : null}
      {chooses && (row.fits || row.attached) ? (
        <div className="chat-parts__do">
          <KitButton
            disabled={busy}
            aria-label={`${row.attached ? c.detach : c.attach}: ${own ?? row.name}`}
            onClick={() =>
              onPress(
                row.attached ? 'detach' : 'attach',
                name.trim() || undefined
              )
            }
          >
            {row.attached ? c.detach : c.attach}
          </KitButton>
          {row.runs ? (
            <KitButton
              disabled={busy}
              aria-label={`${c.run}: ${row.name}`}
              onClick={() => onPress('run')}
            >
              {c.run}
            </KitButton>
          ) : null}
        </div>
      ) : null}
    </li>
  )
}
