import { useState } from 'react'

/** Up to two letters of a name, as uikit/avatar.t27 writes them. */
const initials = (name: string): string =>
  name
    .replace(/^@/, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(w => [...w][0]?.toUpperCase() ?? '')
    .join('') || '·'

/** A filled disc: the picture, or the letters. No ring and no outline (owner's rule of the kit). */
export function Face({
  name,
  src,
  size = 44,
}: {
  name: string
  src?: string | null
  size?: number
}) {
  const [bad, setBad] = useState('')
  return (
    <span
      className="room-face"
      style={{ width: size, height: size, fontSize: Math.max(11, size * 0.36) }}
      aria-hidden="true"
    >
      {src && bad !== src ? (
        <img
          src={src}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setBad(src)}
        />
      ) : (
        initials(name)
      )}
    </span>
  )
}
