import { KitButton } from '@/components/Kit/controls'
import { DustEmblem } from '@/components/Kit/DustEmblem'
import type {
  StudioKind,
  StudioMode,
} from '../../../../packages/vibee-atoms/src/chat-studio'
import type { Lang } from '@/lib/studio'
import { studioCopy, type HolidayPick } from './copy'

/** The first look of the chat: one question, and the holiday decks in season. */
export function StudioHero({
  lang,
  mode,
  snowing,
  onPick,
  onStart,
}: {
  lang: Lang
  mode: StudioMode
  snowing: boolean
  onPick: (pick: HolidayPick) => void
  onStart: (kind: StudioKind, said: string) => void
}) {
  const c = studioCopy(lang)
  return (
    <section className="studio-hero" data-testid="studio-hero">
      {/* The grains fly into what is about to be made. */}
      <DustEmblem mark={mode === 'auto' ? 'tri' : mode} size={96} />
      <h1>{c.title}</h1>
      <p>{c.lead}</p>
      <div className="kit-chips studio-starts">
        {c.starts.map(x => (
          <KitButton key={x.name} onClick={() => onStart(x.kind, x.said)}>
            {x.name}
          </KitButton>
        ))}
      </div>
      {snowing ? (
        <div className="studio-holidays">
          <h2>{c.holidays}</h2>
          <p>{c.holidaysLead}</p>
          <div className="kit-chips">
            {c.picks.map(pick => (
              <KitButton key={pick.id} onClick={() => onPick(pick)}>
                {pick.name}
              </KitButton>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  )
}
