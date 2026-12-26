import { CrewIcon } from '@/components/Kit/CrewOrbit'
import { CREW_LIST } from '../../../../packages/vibee-atoms/src/chat-studio'
import type { Command } from '@/lib/composer'
import type { Lang } from '@/lib/studio'
import { studioCopy } from './copy'

/** What "/" offers, over the field. The field keeps the focus and the arrows. */
export function CommandMenu({
  lang,
  list,
  at,
  onPick,
}: {
  lang: Lang
  list: readonly Command[]
  at: number
  onPick: (x: Command) => void
}) {
  const c = studioCopy(lang)
  return (
    <ul
      className="kit-commands"
      role="listbox"
      id="kit-commands"
      aria-label={c.commands}
    >
      {list.map((x, i) => (
        <li key={x.id} role="none">
          <button
            type="button"
            role="option"
            id={`kit-command-${x.id}`}
            aria-selected={i === at}
            tabIndex={-1}
            // The field must not lose its focus to the list.
            onPointerDown={e => e.preventDefault()}
            onClick={() => onPick(x)}
          >
            <CrewIcon
              id={x.to ?? (x.make === 'auto' ? 'tri' : x.make)}
              size={18}
            />
            <code>/{x.id}</code>
            <span>
              {x.to
                ? CREW_LIST.find(m => m.id === x.to)?.name
                : c.modes[x.make]}
            </span>
            <small>{x.to ? c.crew[x.to] : c.modeHints[x.make]}</small>
          </button>
        </li>
      ))}
    </ul>
  )
}
