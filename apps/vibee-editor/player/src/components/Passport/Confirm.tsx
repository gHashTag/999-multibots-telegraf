import { useEffect, useId, useRef, useState } from 'react'
import { passportCopy } from './copy'
import type { Language } from '@/hooks/useLanguage'
import { KitButton, KitInput } from '@/components/Kit/controls'

interface Props {
  lang: Language
  title: string
  body: string
  action: string
  /** When set, a second question follows: type this word. */
  word?: string
  onConfirm: () => void
  onCancel: () => void
}

/** Asks before anything is deleted. Escape and Cancel both leave it alone. */
export function Confirm(p: Props) {
  const t = passportCopy(p.lang)
  const box = useRef<HTMLDialogElement>(null)
  const id = useId()
  const [asking, setAsking] = useState(false)
  const [typed, setTyped] = useState('')
  const blocked = asking && typed.trim() !== p.word

  useEffect(() => {
    box.current?.showModal?.()
  }, [])

  const go = () => {
    if (p.word && !asking) setAsking(true)
    else p.onConfirm()
  }

  return (
    <dialog
      ref={box}
      className="pass-dialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-body`}
      onCancel={p.onCancel}
    >
      <form
        onSubmit={e => {
          e.preventDefault()
          if (!blocked) go()
        }}
      >
        <h2 id={`${id}-title`}>{p.title}</h2>
        <p id={`${id}-body`}>{p.body}</p>
        {asking && p.word && (
          <label>
            {t.typeWord(p.word)}
            <KitInput
              autoFocus
              autoComplete="off"
              value={typed}
              onChange={e => setTyped(e.target.value)}
            />
          </label>
        )}
        <div className="pass-row">
          <KitButton onClick={p.onCancel}>{t.cancel}</KitButton>
          <KitButton type="submit" disabled={blocked}>
            {p.word && !asking ? t.goOn : p.action}
          </KitButton>
        </div>
      </form>
    </dialog>
  )
}
