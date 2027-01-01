/**
 * THE PROJECT OF THIS ROOM, IN THE SIDEBAR (automation/room-project.t27).
 *
 * One room, one project: the preview opens the entry file of this room and no
 * other room's project. Every control is a T27 UI Kit control (components/Kit);
 * the sidebar itself only places them.
 */
import { useMemo, useState } from 'react'
import {
  KitArea,
  KitButton,
  KitCard,
  KitChips,
  KitInput,
  KitLink,
} from '@/components/Kit/controls'
import { documentFor, projectFileOk, useRoomProject } from '@/lib/roomProject'
import type { Lang } from '@/lib/studio'
import { roomCopy } from './copy'

export function RoomWorkspace({
  roomId,
  roomName,
  lang,
  open,
  onClose,
}: {
  roomId: string
  roomName: string
  lang: Lang
  open: boolean
  onClose: () => void
}) {
  const c = roomCopy(lang)
  const w = c.workspace
  const ws = useRoomProject(roomId)
  const files = useMemo(() => Object.keys(ws.project.files), [ws.project])
  const [pane, setPane] = useState<'preview' | 'code'>('preview')
  const [picked, setPath] = useState(ws.project.entry)
  const [adding, setAdding] = useState('')
  const [note, setNote] = useState('')
  const [restoringRev, setRestoringRev] = useState<number | null>(null)
  // The project can arrive after the first paint: fall back to its entry.
  const path =
    ws.project.files[picked] === undefined ? ws.project.entry : picked
  const code = ws.project.files[path] ?? ''
  const html = useMemo(() => documentFor(ws.project), [ws.project])

  const save = async () => {
    setNote((await ws.save()) ? w.saved : w.failed)
  }
  const restore = async (rev: number) => {
    setRestoringRev(rev)
    const ok = await ws.rollback(rev)
    setRestoringRev(null)
    setNote(ok ? w.restored : ws.error || w.failed)
  }
  const pick = (id: string) => {
    setPath(id)
    setPane('code')
  }

  if (!open) return null

  return (
    <aside className="room-workspace" aria-label={w.title}>
      <header className="room-workspace__head">
        <KitCard className="room-workspace__title">
          <b>{w.title}</b>
          <small>{roomName}</small>
        </KitCard>
        <KitChips
          label={w.view}
          value={pane}
          options={[
            { id: 'preview', name: w.preview },
            { id: 'code', name: w.code },
          ]}
          onPick={setPane}
        />
        <KitButton own className="room-workspace__close" onClick={onClose}>
          ×
        </KitButton>
      </header>

      {pane === 'preview' ? (
        <div className="room-workspace__stage">
          <iframe
            key={html}
            title={`${roomName} - ${w.preview}`}
            srcDoc={html}
            sandbox="allow-scripts"
            referrerPolicy="no-referrer"
            data-testid="room-workspace-preview"
          />
        </div>
      ) : (
        <div className="room-workspace__code">
          <KitChips
            label={w.files}
            value={path}
            options={files.map(f => ({ id: f, name: f, title: f }))}
            onPick={pick}
          />
          <KitButton
            role="quiet"
            className="room-workspace__add"
            onClick={() => setAdding(adding === '' ? ' ' : '')}
          >
            {w.addFile}
          </KitButton>
          {adding !== '' ? (
            <div className="room-workspace__new">
              <KitInput
                bare={false}
                value={adding.trimStart()}
                placeholder={w.fileName}
                aria-label={w.fileName}
                onChange={e => setAdding(e.target.value)}
              />
              <KitButton
                role="primary"
                disabled={!projectFileOk(adding.trim())}
                onClick={() => {
                  if (ws.add(adding.trim())) {
                    setPath(adding.trim())
                    setAdding('')
                  }
                }}
              >
                {w.create}
              </KitButton>
            </div>
          ) : null}
          <KitArea
            className="room-workspace__editor"
            aria-label={`${w.code}: ${path}`}
            rows={18}
            spellCheck={false}
            value={code}
            onChange={e => ws.edit(path, e.target.value)}
          />
          <div className="room-workspace__row">
            <KitButton
              role="primary"
              disabled={ws.busy}
              onClick={() => void save()}
            >
              {ws.busy ? w.saving : w.save}
            </KitButton>
            <KitButton role="quiet" onClick={ws.reset}>
              {w.reset}
            </KitButton>
            {ws.dirty ? (
              <span className="room-workspace__dirty">{w.dirty}</span>
            ) : null}
          </div>
        </div>
      )}

      {ws.error || note ? (
        <p className="room-workspace__note" role="status">
          {ws.error ? (w.errors[ws.error] ?? ws.error) : note}
        </p>
      ) : null}

      <footer className="room-workspace__apps">
        <p>{w.apps}</p>
        <div className="room-workspace__applinks">
          {ws.apps.map(app => (
            <KitLink key={app.key} role="chip" to={app.route} title={app.route}>
              {app.key}
            </KitLink>
          ))}
        </div>
      </footer>

      {ws.history && ws.history.length > 0 && (
        <div className="room-workspace__versions">
          <p>{w.versions}</p>
          {ws.history.map(entry => (
            <div key={entry.rev} className="room-workspace__version">
              <span>rev {entry.rev}</span>
              <span className="room-workspace__version-at">
                {entry.saved_at}
              </span>
              <KitButton
                role="quiet"
                disabled={restoringRev === entry.rev || ws.busy}
                onClick={() => void restore(entry.rev)}
              >
                {restoringRev === entry.rev ? w.restoring : w.restore}
              </KitButton>
            </div>
          ))}
        </div>
      )}
    </aside>
  )
}
