/**
 * THE CONTROLS OF THE KIT, FOR A SCREEN TO PLACE (kit-controls.t27). A screen
 * says what a thing is -- the one action, a chip, a field -- and where it
 * stands. How it looks is components/Kit/controls.css and nowhere else.
 */
import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  ReactNode,
  TextareaHTMLAttributes,
} from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import {
  kitClass,
  type KitRole,
} from '../../../../packages/vibee-atoms/src/kit-controls'

type ButtonRole = Extract<KitRole, 'primary' | 'quiet' | 'round' | 'chip'>

export function KitButton({
  role = 'quiet',
  on,
  className,
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'role'> & {
  role?: ButtonRole
  /** A chosen chip. */
  on?: boolean
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      {...rest}
      className={kitClass(role, className)}
    />
  )
}

export function KitLink({
  role = 'quiet',
  className,
  ...rest
}: Omit<LinkProps, 'role'> & { role?: ButtonRole }) {
  return <Link {...rest} className={kitClass(role, className)} />
}

export function KitArea({
  className,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...rest} className={kitClass('field', className)} />
}

export function KitCard({
  className,
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  return <div {...rest} className={kitClass('card', className)} />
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
