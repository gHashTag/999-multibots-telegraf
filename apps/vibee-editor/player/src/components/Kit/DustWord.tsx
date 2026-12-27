import { useEffect, useMemo, useRef, useState } from 'react'
import { DRAWING_SHARE, starStage } from './particleField'
import { markInside, type DustMark } from './dustMarks'
import { wordInside } from './letters'
import './DustEmblem.css'

/**
 * A HEADING OF STAR PARTICLES: the mark and the word under it, in the letters
 * of the Kit. A new heading is a new target for the same grains, so one flies
 * into the next (particleField.ts: one field, one canvas in the app). The still
 * drawing stays where the factory cannot run or less motion was asked for; a
 * reader hears the word as a heading in both cases.
 */
export function DustWord({
  word,
  mark,
  size,
}: {
  word: string
  mark: DustMark
  size: number
}) {
  const box = useRef<HTMLSpanElement>(null)
  const [alive, setAlive] = useState(false)
  const inside = useMemo(() => wordInside(word, markInside(mark)), [word, mark])
  useEffect(() => {
    if (typeof WebAssembly === 'undefined') return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    let live = true
    void starStage().then(async stage => {
      if (!stage || !live || !box.current) return
      box.current.append(stage.canvas)
      const side = 100 / DRAWING_SHARE
      const pad = (100 - side) / 2
      try {
        await stage.show(
          `<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="1100" viewBox="${pad} ${pad} ${side} ${side}">${inside}</svg>`,
          false
        )
        if (live) setAlive(true)
      } catch {
        stage.canvas.remove()
      }
    })
    return () => {
      live = false
    }
  }, [inside])
  return (
    <h2 className="kit-word" aria-label={word}>
      <span
        ref={box}
        className={alive ? 'kit-emblem is-alive' : 'kit-emblem'}
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 100 100"
          // Our own path data (dustMarks.ts, letterPaths.json); a letter that
          // is not there leaves a gap, the word itself is never put in.
          dangerouslySetInnerHTML={{ __html: inside }}
        />
      </span>
    </h2>
  )
}
