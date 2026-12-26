import { KitButton } from '@/components/Kit/controls'
import { KitMark } from '@/components/Kit/KitMark'
import type { Lang } from '@/lib/studio'
import { studioCopy, type HolidayPick } from './copy'

/** The first look of the chat: one question, and the holiday decks in season. */
export function StudioHero({
  lang,
  snowing,
  onPick,
}: {
  lang: Lang
  snowing: boolean
  onPick: (pick: HolidayPick) => void
}) {
  const c = studioCopy(lang)
  return (
    <section className="studio-hero" data-testid="studio-hero">
      <KitMark size={72} />
      <h1>{c.title}</h1>
      <p>{c.lead}</p>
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
