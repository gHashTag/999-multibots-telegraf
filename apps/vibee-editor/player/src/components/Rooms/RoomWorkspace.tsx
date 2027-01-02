/**
 * THE PROJECT OF THIS ROOM, IN THE SIDEBAR (automation/room-project.t27).
 *
 * One room, one project, five tabs: the page on a phone, a tablet or a computer;
 * what Builder sees of it (automation/room-eye.t27); its files; its versions; the
 * apps of T27. The panel is as wide as a person drags it, and reads the project
 * again when a new line comes to the chat. Every control is a T27 UI Kit
 * control (components/Kit); the sidebar only places them.
 */
import {
  Maximize2,
  Minimize2,
  Monitor,
  RotateCw,
  Smartphone,
  Tablet,
  X,
} from 'lucide-react'
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react'
import {
  KitArea,
  KitButton,
  KitInput,
  KitLink,
  KitSelect,
} from '@/components/Kit/controls'
import { onLanded, pressCommons } from '@/lib/commons'
import {
  documentFor,
  pageOf,
  projectFileOk,
  useRoomProject,
} from '@/lib/roomProject'
import type { Lang } from '@/lib/studio'
import { useRoomEye, type Sight } from '@/lib/useRoomEye'
import { kindOfFile } from '../../../../packages/vibee-atoms/src/room-commons'
import type { EyeView } from '../../../../packages/vibee-atoms/src/room-eye'
import { OVER_PX } from '../../../../packages/vibee-atoms/src/spec/room-eye.gen'
import { noChange } from '../../../../packages/vibee-atoms/src/spec/room-eye.logic'
import { roomCopy, type RoomCopy } from './copy'

type Words = RoomCopy['workspace']
type Project = ReturnType<typeof useRoomProject>
const TABS = ['preview', 'eye', 'code', 'versions', 'apps'] as const
type Tab = (typeof TABS)[number]
const DEVICES = [
  { id: 'phone', width: 390, Icon: Smartphone }, // t27-plumbing: widths of a preview frame
  { id: 'tablet', width: 820, Icon: Tablet }, // t27-plumbing: widths of a preview frame
  { id: 'computer', width: 1280, Icon: Monitor }, // t27-plumbing: widths of a preview frame
] as const
const WIDE = { min: 340, start: 440, step: 24, key: 't27:room-panel' } // t27-plumbing: layout of the panel

/** What is wrong in a view, in the words of the person. */
const troubles = (v: EyeView, w: Words) => [
  ...(v.empty ? [w.blank] : []),
  ...v.errors,
  ...(v.over > OVER_PX ? [w.over(v.over)] : []),
  ...v.small.map(w.tiny),
]

export function RoomWorkspace({
  roomId,
  roomName,
  lang,
  open,
  beat,
  onOpen,
  onClose,
  onAsk,
}: {
  roomId: string
  roomName: string
  lang: Lang
  open: boolean
  /** Changes with every line of the chat: Builder may have written. */
  beat: number
  onOpen: () => void
  onClose: () => void
  /** Puts words for Builder into the field of the chat; the person sends them. */
  onAsk: (text: string) => void
}) {
  const w = roomCopy(lang).workspace
  const ws = useRoomProject(roomId)
  const { reload } = ws
  const sight = useRoomEye(
    roomId,
    ws.project,
    !ws.dirty,
    open || (ws.project.rev ?? 0) > ws.looked,
    ws.looked
  )
  const [tab, setTab] = useState<Tab>('preview')
  const [picked, setPicked] = useState<string | null>(null)
  const [full, setFull] = useState(false)
  const [width, setWidth] = useState(
    () => Number(localStorage.getItem(WIDE.key)) || WIDE.start
  )
  useEffect(() => {
    if (beat) void reload()
  }, [beat, reload])
  const show = useRef(onOpen)
  useEffect(() => {
    show.current = onOpen
  })
  useEffect(
    () =>
      onLanded(path => {
        void reload().then(() => {
          setPicked(path)
          setTab(path.endsWith('.html') ? 'preview' : 'code')
          show.current()
        })
      }),
    [reload]
  )

  // A file can vanish with a version: fall back to the start page.
  const path =
    picked && ws.project.files[picked] !== undefined ? picked : ws.project.entry
  const wrong = sight.shots.reduce((n, v) => n + troubles(v, w).length, 0)
  const resize = (next: number) => {
    const fit = Math.max(WIDE.min, Math.min(next, window.innerWidth * 0.7)) // t27-plumbing: the talk keeps its place
    setWidth(fit)
    localStorage.setItem(WIDE.key, String(Math.round(fit)))
  }

  if (!open) return null

  return (
    <aside
      className={`room-workspace${full ? ' room-workspace--full' : ''}`}
      style={{ '--panel': `${width}px` } as CSSProperties}
      aria-label={w.title}
    >
      <div
        className="room-workspace__edge"
        role="separator"
        aria-orientation="vertical"
        aria-label={w.width}
        aria-valuenow={Math.round(width)}
        tabIndex={0}
        onPointerDown={e => e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={e => {
          if (e.currentTarget.hasPointerCapture(e.pointerId))
            resize(window.innerWidth - e.clientX)
        }}
        onKeyDown={e => {
          if (e.key === 'ArrowLeft') resize(width + WIDE.step)
          if (e.key === 'ArrowRight') resize(width - WIDE.step)
        }}
      />
      <header className="room-workspace__head">
        <div className="room-workspace__title">
          <b>{roomName}</b>
          <small data-dirty={ws.dirty || undefined}>
            {ws.dirty
              ? w.dirty
              : `${w.clean}${ws.project.rev ? ` · v${ws.project.rev}` : ''}`}
          </small>
        </div>
        <KitButton
          role="round"
          className="room-workspace__full"
          aria-label={full ? w.small : w.full}
          title={full ? w.small : w.full}
          onClick={() => setFull(v => !v)}
        >
          {full ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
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

      <div className="room-workspace__tabs" role="tablist" aria-label={w.view}>
        {TABS.map(id => (
          <KitButton
            key={id}
            role="tab"
            aria="tab"
            own
            className="room-workspace__tab"
            aria-pressed={undefined}
            aria-selected={tab === id}
            onClick={() => setTab(id)}
          >
            {id === 'code' ? w.files : w[id]}
            {id === 'eye' && wrong ? <i>{wrong}</i> : null}
          </KitButton>
        ))}
      </div>

      {ws.newer ? (
        <div className="room-workspace__bar" role="status">
          <span>{w.newer}</span>
          <KitButton onClick={() => void ws.takeNewer()}>
            {w.takeNewer}
          </KitButton>
        </div>
      ) : null}
      {ws.error ? (
        <p className="room-workspace__note" role="status">
          {w.errors[ws.error] ?? w.failed}
        </p>
      ) : null}

      {tab === 'preview' ? (
        <Preview w={w} ws={ws} path={path} onPick={setPicked} />
      ) : null}
      {tab === 'preview' ? (
        <SightLine
          w={w}
          before={ws.looked > 0 && ws.looked >= (ws.project.rev ?? 0)}
          sight={sight}
          wrong={wrong}
          onMore={() => setTab('eye')}
        />
      ) : null}
      {tab === 'eye' ? (
        <Eye w={w} sight={sight} wrong={wrong} onAsk={onAsk} />
      ) : null}
      {tab === 'code' ? (
        <Files
          lang={lang}
          ws={ws}
          room={roomId}
          path={path}
          onPick={setPicked}
        />
      ) : null}
      {tab === 'versions' ? <Versions w={w} ws={ws} lang={lang} /> : null}
      {tab === 'apps' ? (
        <div className="room-workspace__grid">
          {ws.apps.map(app => (
            <KitLink key={app.key} to={app.route} title={app.route}>
              {app.key.replaceAll('_', ' ')}
            </KitLink>
          ))}
        </div>
      ) : null}
    </aside>
  )
}

/** The page in the frame of a device, made smaller until it fits the panel. */
function Preview({
  w,
  ws,
  path,
  onPick,
}: {
  w: Words
  ws: Project
  path: string
  onPick: (path: string) => void
}) {
  const [device, setDevice] = useState<(typeof DEVICES)[number]['id']>('phone')
  const [times, setTimes] = useState(0)
  const stage = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = stage.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(([e]) =>
      setBox({ w: e.contentRect.width, h: e.contentRect.height })
    )
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  const pages = Object.keys(ws.project.files).filter(f => f.endsWith('.html'))
  const page = pages.includes(path) ? path : ws.project.entry
  const html = useMemo(() => documentFor(ws.project, page), [ws.project, page])
  const width = DEVICES.find(d => d.id === device)!.width
  const scale = box.w ? Math.min(1, box.w / width) : 1
  return (
    <>
      <div className="room-workspace__bar">
        <KitSelect
          own
          className="room-workspace__page"
          aria-label={w.page}
          value={page}
          onChange={e => onPick(e.target.value)}
        >
          {pages.map(f => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </KitSelect>
        <div role="group" aria-label={w.device} className="room-workspace__set">
          {DEVICES.map(({ id, Icon }) => (
            <KitButton
              key={id}
              role="round"
              on={device === id}
              aria-label={w[id]}
              title={w[id]}
              onClick={() => setDevice(id)}
            >
              <Icon size={18} />
            </KitButton>
          ))}
          <KitButton
            role="round"
            aria-label={w.reload}
            title={w.reload}
            onClick={() => {
              setTimes(n => n + 1)
              void ws.reload()
            }}
          >
            <RotateCw size={18} />
          </KitButton>
        </div>
      </div>
      <div className="room-workspace__stage" ref={stage}>
        <iframe
          key={`${times}:${html}`}
          title={`${w.preview}: ${page}`}
          srcDoc={html}
          sandbox="allow-scripts"
          referrerPolicy="no-referrer"
          data-testid="room-workspace-preview"
          style={{
            width,
            height: box.h ? box.h / scale : '100%',
            transform: `scale(${scale})`,
            left: box.w ? Math.max(0, (box.w - width * scale) / 2) : 0,
          }}
        />
      </div>
    </>
  )
}

function SightLine({
  w,
  sight,
  wrong,
  onMore,
  before,
}: {
  w: Words
  /** Somebody else's browser has looked at this revision. */
  before: boolean
  sight: Sight
  wrong: number
  onMore: () => void
}) {
  const say = sight.looking
    ? w.looking
    : sight.mending
      ? w.mending
      : !sight.shots.length
        ? before
          ? w.seenBefore
          : w.notSeen
        : wrong
          ? w.wrong(wrong)
          : w.fine
  return (
    <KitButton
      role="bare"
      own
      className="room-workspace__sight"
      data-wrong={wrong > 0 || undefined}
      onClick={onMore}
    >
      <span role="status">{say}</span>
      <span aria-hidden="true">›</span>
    </KitButton>
  )
}

/** The two pictures Builder gets, and what was measured on them. */
function Eye({
  w,
  sight,
  wrong,
  onAsk,
}: {
  w: Words
  sight: Sight
  wrong: number
  onAsk: (text: string) => void
}) {
  const all = sight.shots.flatMap(v =>
    troubles(v, w).map(t => `${w.at(v.width)}: ${t}`)
  )
  return (
    <div className="room-workspace__scroll">
      <p className="room-workspace__note" role="status">
        {sight.looking ? w.looking : sight.mending ? w.mending : w.eyeHint}
      </p>
      {sight.shots.length ? null : (
        <p className="room-workspace__note">{w.notSeen}</p>
      )}
      {sight.shots.map(v => {
        const bad = troubles(v, w)
        return (
          <figure key={v.width} className="room-workspace__shot">
            {v.shot ? (
              <img
                src={v.shot}
                alt={w.at(v.width)}
                onError={e => (e.currentTarget.hidden = true)}
              />
            ) : null}
            <figcaption>
              <b>
                {w.at(v.width)} · {v.width} px
              </b>
              {bad.length ? (
                <ul>
                  {bad.map(t => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              ) : (
                <span>{w.fine}</span>
              )}
              {v.changed !== null && noChange(true, v.changed) ? (
                <span>{w.same}</span>
              ) : null}
            </figcaption>
          </figure>
        )
      })}
      {sight.look ? (
        <p className="room-workspace__note">
          {sight.look.seen ? `${w.says}: ${sight.look.seen}` : w.noVision}
        </p>
      ) : null}
      {wrong && !sight.mending ? (
        <KitButton
          role="primary"
          onClick={() => onAsk(`${w.fixAsk}\n${all.join('\n')}`)}
        >
          {w.fix}
        </KitButton>
      ) : null}
    </div>
  )
}

function Files({
  lang,
  ws,
  room,
  path,
  onPick,
}: {
  lang: Lang
  ws: Project
  room: string
  path: string
  onPick: (path: string) => void
}) {
  const { workspace: w, commons: c } = roomCopy(lang)
  const [adding, setAdding] = useState<string | null>(null)
  const [sharing, setSharing] = useState<{ name: string; note: string } | null>(
    null
  )
  const [said, setSaid] = useState('')
  const code = ws.project.files[path] ?? ''
  const kind = kindOfFile(path)
  const first = path === ws.project.entry
  const save = async () => setSaid((await ws.save()) ? w.saved : w.failed)
  const keys = (e: KeyboardEvent) => {
    if (e.key.toLowerCase() !== 's' || !(e.metaKey || e.ctrlKey)) return
    e.preventDefault()
    void save()
  }
  const download = () => {
    const url = URL.createObjectURL(
      new Blob([kind === 'screens' ? pageOf(ws.project, path) : code])
    )
    const a = document.createElement('a')
    a.href = url
    a.download = path.split('/').pop() ?? path
    a.click()
    URL.revokeObjectURL(url)
  }
  const share = async () => {
    if (!sharing || !kind) return
    const a = await pressCommons(room, {
      do: 'share',
      kind,
      ...sharing,
      path,
      // A screen leaves with its own styles and scripts inside.
      text: kind === 'screens' ? pageOf(ws.project, path) : code,
    })
    if (typeof a === 'string') return setSaid(c.errors[a] ?? c.errors.other)
    setSharing(null)
    setSaid(c.shared)
  }
  return (
    <div className="room-workspace__code" onKeyDown={keys}>
      <div className="room-workspace__bar">
        <KitSelect
          own
          className="room-workspace__page"
          aria-label={w.files}
          value={path}
          onChange={e => {
            onPick(e.target.value)
            setSharing(null)
          }}
        >
          {Object.keys(ws.project.files).map(f => (
            <option key={f} value={f}>
              {f === ws.project.entry ? `${f} (${w.first})` : f}
            </option>
          ))}
        </KitSelect>
        <KitButton onClick={() => setAdding(adding === null ? '' : null)}>
          {w.addFile}
        </KitButton>
      </div>
      {adding !== null ? (
        <form
          className="room-workspace__bar"
          onSubmit={e => {
            e.preventDefault()
            if (!ws.add(adding.trim())) return
            onPick(adding.trim())
            setAdding(null)
          }}
        >
          <KitInput
            own
            autoFocus
            className="room-workspace__page"
            value={adding}
            placeholder={w.fileName}
            aria-label={w.fileName}
            onChange={e => setAdding(e.target.value)}
          />
          <KitButton type="submit" disabled={!projectFileOk(adding.trim())}>
            {w.create}
          </KitButton>
        </form>
      ) : null}
      <KitArea
        own
        className="room-workspace__editor"
        aria-label={`${w.code}: ${path}`}
        spellCheck={false}
        value={code}
        onChange={e => ws.edit(path, e.target.value)}
      />
      {sharing ? (
        <form
          className="room-workspace__share"
          onSubmit={e => {
            e.preventDefault()
            void share()
          }}
        >
          <b>{c.shareTo}</b>
          <p className="room-workspace__note">{c.shareSure}</p>
          <KitInput
            own
            autoFocus
            className="room-workspace__page"
            value={sharing.name}
            aria-label={c.name}
            placeholder={c.name}
            onChange={e => setSharing({ ...sharing, name: e.target.value })}
          />
          <KitInput
            own
            className="room-workspace__page"
            value={sharing.note}
            aria-label={c.note}
            placeholder={c.note}
            onChange={e => setSharing({ ...sharing, note: e.target.value })}
          />
          <div className="room-workspace__bar">
            <KitButton
              role="primary"
              type="submit"
              disabled={!sharing.name.trim()}
            >
              {c.shareTo}
            </KitButton>
            <KitButton onClick={() => setSharing(null)}>{c.close}</KitButton>
          </div>
        </form>
      ) : null}
      {said ? (
        <p className="room-workspace__note" role="status">
          {said}
        </p>
      ) : null}
      <div className="room-workspace__bar">
        <KitButton
          role="primary"
          disabled={ws.busy || !ws.dirty}
          onClick={() => void save()}
        >
          {ws.busy ? w.saving : w.save}
        </KitButton>
        {kind ? (
          <KitButton
            onClick={() => setSharing(sharing ? null : { name: '', note: '' })}
          >
            {c.share}
          </KitButton>
        ) : null}
        <KitButton
          onClick={() =>
            void navigator.clipboard
              .writeText(code)
              .then(() => setSaid(w.copied))
              .catch(() => setSaid(w.failed))
          }
        >
          {w.copy}
        </KitButton>
        <KitButton onClick={download}>{w.download}</KitButton>
        {!first && kind === 'screens' ? (
          <KitButton onClick={() => ws.openWith(path)}>{w.makeFirst}</KitButton>
        ) : null}
        {first ? null : (
          <KitButton
            onClick={() => {
              if (window.confirm(w.removeSure(path))) ws.remove(path)
            }}
          >
            {w.remove}
          </KitButton>
        )}
      </div>
    </div>
  )
}

function Versions({ w, ws, lang }: { w: Words; ws: Project; lang: Lang }) {
  const time = new Intl.DateTimeFormat(lang, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
  const when = (at: string) => {
    const d = new Date(at.replace(' ', 'T').replace(/([+-]\d\d)$/, '$1:00'))
    return Number.isNaN(d.getTime()) ? at : time.format(d)
  }
  return (
    <div className="room-workspace__scroll">
      {ws.project.rev ? (
        <div className="room-workspace__version">
          <b>v{ws.project.rev}</b>
          <span>{w.current}</span>
        </div>
      ) : null}
      {ws.history.length ? null : (
        <p className="room-workspace__note">{w.noVersions}</p>
      )}
      {ws.history.map(x => (
        <div key={x.rev} className="room-workspace__version">
          <b>v{x.rev}</b>
          <span>{when(x.saved_at)}</span>
          <KitButton
            disabled={ws.busy}
            aria-label={`${w.restore}: v${x.rev}`}
            onClick={() => {
              if (window.confirm(w.restoreSure(x.rev))) void ws.rollback(x.rev)
            }}
          >
            {w.restore}
          </KitButton>
        </div>
      ))}
      <KitButton
        onClick={() => {
          if (window.confirm(w.resetSure)) ws.reset()
        }}
      >
        {w.reset}
      </KitButton>
    </div>
  )
}
