/**
 * THE CONTROLS OF THE KIT, FOR A SCREEN TO PLACE (kit-controls.t27). A screen
 * says what a thing is -- the one action, a chip, a field -- and where it
 * stands. How it looks is components/Kit/controls.css and nowhere else.
 */
import type { AriaRole, ComponentProps, ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import {
  kitClass,
  type KitRole,
} from '../../../../packages/vibee-atoms/src/kit-controls'

type ButtonRole = Extract<
  KitRole,
  'primary' | 'quiet' | 'round' | 'chip' | 'choice' | 'tab' | 'link' | 'bare'
>
/** The look is the kit's; with `own` the size stays the one its screen gives. */
type Own = { own?: boolean }
const wear = (role: KitRole, own?: boolean, className?: string) =>
  kitClass(role, [own && 'kit-own', className].filter(Boolean).join(' '))

export function KitButton({
  role = 'quiet',
  on,
  own,
  aria,
  className,
  ...rest
}: Omit<ComponentProps<'button'>, 'role'> &
  Own & {
    role?: ButtonRole
    /** A chosen chip or tab, a round button that is switched on. */
    on?: boolean
    /** What it is to a screen reader when `button` is not enough: a tab. */
    aria?: AriaRole
  }) {
  return (
    <button
      type="button"
      role={aria}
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

export function KitArea({
  own,
  className,
  ...rest
}: ComponentProps<'textarea'> & Own) {
  return <textarea {...rest} className={wear('field', own, className)} />
}

export function KitInput({
  own,
  bare,
  className,
  ...rest
}: ComponentProps<'input'> &
  Own & {
    /** It stands inside a box that is the field already. */
    bare?: boolean
  }) {
  return (
    <input
      {...rest}
      className={wear(bare ? 'bare' : 'field', own, className)}
    />
  )
}

export function KitSelect({
  own,
  className,
  ...rest
}: ComponentProps<'select'> & Own) {
  return <select {...rest} className={wear('field', own, className)} />
}

type Special = Omit<ComponentProps<'input'>, 'type'> & Own

/** A number a person drags. */
export function KitRange({ own, className, ...rest }: Special) {
  return (
    <input {...rest} type="range" className={wear('range', own, className)} />
  )
}

/** A colour. */
export function KitSwatch({ own, className, ...rest }: Special) {
  return (
    <input {...rest} type="color" className={wear('swatch', own, className)} />
  )
}

/** A tick; with `role="switch"` a choice that takes effect at once. */
export function KitCheck({ own, className, ...rest }: Special) {
  return (
    <input
      {...rest}
      type="checkbox"
      className={wear('check', own, className)}
    />
  )
}

/** A file: it lies unseen over the button that names it. */
export function KitFile({ own, className, ...rest }: Special) {
  return (
    <input {...rest} type="file" className={wear('file', own, className)} />
  )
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
