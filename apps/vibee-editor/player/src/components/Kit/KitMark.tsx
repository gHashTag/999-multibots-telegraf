import { MARK_BOX, MARK_PETALS } from './mark'

/** The mark, its petals breathing one after another (kit.css). */
export function KitMark({
  size,
  className,
}: {
  size: number
  className?: string
}) {
  return (
    <svg
      className={className ? `kit-mark ${className}` : 'kit-mark'}
      viewBox={MARK_BOX}
      width={size}
      height={size}
      fill="currentColor"
      aria-hidden="true"
    >
      {MARK_PETALS.map((d, i) => (
        <path key={d} d={d} style={{ animationDelay: `${(i % 9) * -0.36}s` }} />
      ))}
    </svg>
  )
}
