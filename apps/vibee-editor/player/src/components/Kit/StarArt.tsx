import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { rosette } from './guilloche'
import { drawingOf, starStage } from './particleField'
import './StarArt.css'

/**
 * THE ART OF A FULL-SCREEN STEP: an engraving woven from the step's name, as a
 * passport's is from its number, with the step's icon in the open middle,
 * gathered out of star particles by the Kit's factory (particleField.ts).
 *
 * The first screen, the sign-in and the eight steps of the welcome road all
 * use it, and they share one field of particles: going from one screen to the
 * next, the same particles fly into the next drawing. The still drawing stays
 * where the factory cannot run or less motion was asked for.
 */
export function StarArt({ seed, icon }: { seed: string; icon: ReactNode }) {
  const lines = useMemo(() => rosette(`t27-${seed}`), [seed])
  const box = useRef<HTMLDivElement>(null)
  const mark = useRef<HTMLSpanElement>(null)
  const [alive, setAlive] = useState(false)
  useEffect(() => {
    if (typeof WebAssembly === 'undefined') return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    let live = true
    void starStage().then(async stage => {
      const drawing = mark.current?.querySelector('svg')?.innerHTML
      if (!stage || !live || !box.current || !drawing) return
      box.current.append(stage.canvas)
      try {
        await stage.show(drawingOf(lines, drawing))
        if (live) setAlive(true)
      } catch {
        stage.canvas.remove()
      }
    })
    return () => {
      live = false
    }
  }, [lines])
  return (
    <div
      ref={box}
      className={alive ? 'kit-art is-alive' : 'kit-art'}
      aria-hidden="true"
    >
      <svg viewBox="-100 -100 200 200">
        {lines.map((d, i) => (
          <path key={i} d={d} style={{ opacity: 0.22 + 0.055 * i }} />
        ))}
      </svg>
      <span ref={mark}>{icon}</span>
    </div>
  )
}
