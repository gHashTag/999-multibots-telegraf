/**
 * THE HANDS OF THE FIELD: it grows with the line, takes files that are pasted
 * or dropped, understands "/", and never sends a word that a keyboard is still
 * composing. The page keeps the text; how it looks is Studio.css.
 */
import {
  useEffect,
  useLayoutEffect,
  useState,
  type KeyboardEvent,
  type RefObject,
} from 'react'
import {
  CREW,
  MODES,
  OWNER_MODES,
} from '../../../packages/vibee-atoms/src/spec/chat-studio.gen'
import type {
  CrewId,
  StudioMode,
} from '../../../packages/vibee-atoms/src/chat-studio'

/** "/deck", "/god", "/hermes": the same choices as in the lists under the field. */
export type Command =
  | { id: string; to: CrewId; make?: undefined }
  | { id: string; make: StudioMode; to?: undefined }
export const COMMANDS: readonly Command[] = [
  ...MODES.map(make => ({ id: make === 'auto' ? 'task' : make, make })),
  ...CREW.map(to => ({ id: to, to })),
]

/** The commands that begin so; none once the line is more than one word. */
export function commandsFor(text: string, owner: boolean): Command[] {
  const m = /^\/([a-z]*)$/i.exec(text)
  if (!m) return []
  const word = m[1].toLowerCase()
  return COMMANDS.filter(
    x => x.id.startsWith(word) && (owner || !needsOwner(x))
  )
}
/** Hermes, DSH and GODMODE work on the server and answer to its owner only. */
const needsOwner = (x: Command) =>
  OWNER_MODES.some(m => m === x.make) ||
  (x.to !== undefined && x.to !== CREW[0])

/** A whole command and a space: "/reel " is taken at once, the rest is the line. */
export function commandIn(
  text: string,
  owner: boolean
): { command: Command; rest: string } | null {
  const m = /^\/([a-z]+)\s([\s\S]*)$/i.exec(text)
  const command =
    m &&
    COMMANDS.find(x => x.id === m[1].toLowerCase() && (owner || !needsOwner(x)))
  return command ? { command, rest: m[2] } : null
}

/** Enter that picks a word in a Japanese, Chinese or Korean keyboard is not a send. */
export const composing = (e: KeyboardEvent): boolean =>
  e.nativeEvent.isComposing || e.keyCode === 229

/** A finger has no Shift: there Enter is a new line and the disc sends. */
export const byFinger = (): boolean =>
  typeof window !== 'undefined' &&
  Boolean(window.matchMedia?.('(pointer: coarse)').matches)

/** As tall as the text, whoever put it there: a key, a kept draft, a command. */
export function useGrow(
  ref: RefObject<HTMLTextAreaElement | null>,
  text: string
) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = ''
    if (text) el.style.height = `${el.scrollHeight}px`
  }, [ref, text])
}

/** "/" anywhere on the page goes to the field, as in every editor. */
export function useSlashFocus(
  ref: RefObject<HTMLTextAreaElement | null>,
  on: boolean
) {
  useEffect(() => {
    if (!on) return
    const key = (e: globalThis.KeyboardEvent) => {
      const at = e.target as HTMLElement | null
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return
      if (at?.closest?.('input, textarea, select, [contenteditable=true]'))
        return
      e.preventDefault()
      ref.current?.focus()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [ref, on])
}

/** Files held over the page; the handlers belong on the box that takes them. */
export function useDrop(onFiles: (files: FileList) => void) {
  const [over, setOver] = useState(false)
  const holds = (e: React.DragEvent) =>
    Array.from(e.dataTransfer?.types ?? []).includes('Files')
  return {
    over,
    drop: {
      onDragOver: (e: React.DragEvent) => {
        if (!holds(e)) return
        e.preventDefault()
        setOver(true)
      },
      onDragLeave: (e: React.DragEvent) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null))
          setOver(false)
      },
      onDrop: (e: React.DragEvent) => {
        if (!holds(e)) return
        e.preventDefault()
        setOver(false)
        onFiles(e.dataTransfer.files)
      },
    },
  }
}
