/**
 * THE ROOM'S APP IN THE CHAT FEED (automation/room-project.t27).
 *
 * The sidebar shows the project on a wide screen and hides it behind a button
 * on a phone. This card puts the same preview, its version list and the
 * Restore button into the feed itself, so the work on the app is seen while
 * reading the talk. It reads the same room project as the sidebar and never
 * another room's project.
 */
import { useMemo, useState } from 'react'
import { KitButton } from '@/components/Kit/controls'
import { documentFor, useRoomProject } from '@/lib/roomProject'
import type { Lang } from '@/lib/studio'
import { roomCopy } from './copy'

export function RoomFeedPreview({
  roomId,
  roomName,
  lang,
}: {
  roomId: string
  roomName: string
  lang: Lang
}) {
  const w = roomCopy(lang).workspace
  const ws = useRoomProject(roomId)
  const html = useMemo(() => documentFor(ws.project), [ws.project])
  const [restoringRev, setRestoringRev] = useState<number | null>(null)
  const [note, setNote] = useState('')

  const restore = async (rev: number) => {
    setRestoringRev(rev)
    const ok = await ws.rollback(rev)
    setRestoringRev(null)
    setNote(ok ? w.restored : ws.error || w.failed)
  }

  if (!ws.seen) return null

  return (
    <section
      className="room-feed-preview"
      aria-label={w.title}
      data-testid="room-feed-preview"
    >
      <header className="room-feed-preview__head">
        <b>{w.title}</b>
        <small>
          {roomName}
          {ws.project.rev ? ` \u00b7 rev ${ws.project.rev}` : ''}
        </small>
      </header>
      <div className="room-feed-preview__stage">
        <iframe
          key={html}
          title={`${roomName} - ${w.preview}`}
          srcDoc={html}
          sandbox="allow-scripts"
          referrerPolicy="no-referrer"
          data-testid="room-feed-preview-frame"
        />
      </div>
      {ws.history.length > 0 ? (
        <div
          className="room-feed-preview__versions"
          data-testid="room-feed-versions"
        >
          <p>{w.versions}</p>
          {ws.history.map(entry => (
            <div key={entry.rev} className="room-feed-preview__version">
              <span>rev {entry.rev}</span>
              <span>{entry.saved_at}</span>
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
      ) : null}
      {ws.error || note ? (
        <p className="room-feed-preview__note" role="status">
          {ws.error ? (w.errors[ws.error] ?? ws.error) : note}
        </p>
      ) : null}
    </section>
  )
}
