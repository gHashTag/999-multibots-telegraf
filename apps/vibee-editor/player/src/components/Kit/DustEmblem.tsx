import { useEffect, useRef, useState } from 'react'
import { DRAWING_SHARE, starStage } from './particleField'
import { markInside, markPicture, type DustMark } from './dustMarks'
import './DustEmblem.css'

/**
 * ONE MARK OF STAR PARTICLES. A new mark is a new target for the same grains,
 * so they fly from one into the next, as on the welcome screen: this is the
 * Kit's one field (particleField.ts) and there is one emblem on a page. Where
 * the factory cannot run, or less motion was asked for, the still mark stays.
 */
export function DustEmblem({ mark, size }: { mark: DustMark; size: number }) {
  const box = useRef<HTMLSpanElement>(null)
  const [alive, setAlive] = useState(false)
  useEffect(() => {
    if (typeof WebAssembly === 'undefined') return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    let live = true
    void starStage().then(async stage => {
      if (!stage || !live || !box.current) return
      box.current.append(stage.canvas)
      try {
        await stage.show(markPicture(mark, 1100, DRAWING_SHARE), false)
        if (live) setAlive(true)
      } catch {
        stage.canvas.remove()
      }
    })
    return () => {
      live = false
    }
  }, [mark])
  return (
    <span
      ref={box}
      className={alive ? 'kit-emblem is-alive' : 'kit-emblem'}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        // Our own path data (dustMarks.ts), the same the factory reads.
        dangerouslySetInnerHTML={{ __html: markInside(mark) }}
      />
    </span>
  )
}
