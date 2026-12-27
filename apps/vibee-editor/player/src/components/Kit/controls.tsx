/**
 * THE CONTROLS OF THE KIT, FOR A SCREEN TO PLACE (kit-controls.t27). A screen
 * says what a thing is -- the one action, a chip, a field -- and where it
 * stands. How it looks is components/Kit/controls.css and nowhere else.
 */
import type { ComponentProps, ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import {
  kitClass,
  type KitRole,
} from '../../../../packages/vibee-atoms/src/kit-controls'

type ButtonRole = Extract<
  KitRole,
  'primary' | 'quiet' | 'round' | 'chip' | 'choice'
>
/** The look is the kit's; with `own` the size stays the one its screen gives. */
type Own = { own?: boolean }
const wear = (role: KitRole, own?: boolean, className?: string) =>
  kitClass(role, [own && 'kit-own', className].filter(Boolean).join(' '))

export function KitButton({
  role = 'quiet',
  on,
  own,
  className,
  ...rest
}: Omit<ComponentProps<'button'>, 'role'> &
  Own & {
    role?: ButtonRole
    /** A chosen chip. */
    on?: boolean
  }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      {...rest}
      className={wear(role, own, className)}
    />
  )
}

export function KitLink({
  role = 'quiet',
  own,
  className,
  ...rest
}: Omit<LinkProps, 'role'> & Own & { role?: ButtonRole }) {
  return <Link {...rest} className={wear(role, own, className)} />
}

/** A press that leaves the app: an address outside of it, a file. */
export function KitAnchor({
  role = 'quiet',
  own,
  className,
  ...rest
}: Omit<ComponentProps<'a'>, 'role'> & Own & { role?: ButtonRole }) {
  return <a {...rest} className={wear(role, own, className)} />
}

export function KitArea({ className, ...rest }: ComponentProps<'textarea'>) {
  return <textarea {...rest} className={kitClass('field', className)} />
}

export function KitInput({ className, ...rest }: ComponentProps<'input'>) {
  return <input {...rest} className={kitClass('field', className)} />
}

export function KitSelect({ className, ...rest }: ComponentProps<'select'>) {
  return <select {...rest} className={kitClass('field', className)} />
}

export function KitCard({
  as: Tag = 'div',
  className,
  ...rest
}: ComponentProps<'div'> & { as?: 'div' | 'section' | 'article' }) {
  return <Tag {...rest} className={kitClass('card', className)} />
}

/** One of several, as chips. */
export function KitChips<T extends string>({
  label,
  value,
  options,
  onPick,
}: {
  label: string
  value: T
  options: readonly { id: T; name: ReactNode; title?: string }[]
  onPick: (id: T) => void
}) {
  return (
    <div className="kit-chips" role="group" aria-label={label}>
      {options.map(o => (
        <KitButton
          key={o.id}
          role="chip"
          on={o.id === value}
          title={o.title}
          onClick={() => onPick(o.id)}
        >
          {o.name}
        </KitButton>
      ))}
    </div>
  )
}
