import { useEffect, useRef, useState } from 'react'
import type {
  EyeLook,
  EyeShot,
} from '../../../packages/vibee-atoms/src/room-eye'
import { lookAt, sendLook } from './roomEye'
import type { RoomProject } from './roomProject'

export interface Sight {
  looking: boolean
  shots: EyeShot[]
  look: EyeLook | null
  /** Builder was sent back to mend what it saw. */
  mending: boolean
}
const BLIND: Sight = { looking: false, shots: [], look: null, mending: false }

/** Looks at every new saved revision once and tells the server what was there. */
export function useRoomEye(
  room: string,
  project: RoomProject,
  saved: boolean,
  /** The panel is open, or nobody has looked at this revision yet. */
  wanted: boolean,
  /** The newest revision the server has a look of. */
  looked: number
): Sight {
  const [sight, setSight] = useState(BLIND)
  const before = useRef<EyeShot[]>([])
  const last = useRef(0)
  const page = useRef(project)
  useEffect(() => {
    page.current = project
  })
  const rev = saved && wanted ? (project.rev ?? 0) : 0
  const known = useRef(looked)
  useEffect(() => {
    known.current = looked
  })
  useEffect(() => {
    if (!rev || rev === last.current) return
    let live = true
    let done = false
    last.current = rev
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the look starts here and its end fills the state
    setSight(old => ({ ...old, looking: true, mending: false }))
    void lookAt(page.current, before.current)
      .then(async shots => {
        if (!live) return
        before.current = shots
        setSight(old => ({ ...old, shots }))
        if (known.current >= rev) {
          done = true
          setSight(old => ({ ...old, looking: false }))
          return
        }
        const a = await sendLook(room, rev, shots)
        if (!live) return
        done = true
        setSight({
          looking: false,
          shots,
          look: typeof a === 'string' ? null : a.look,
          mending: typeof a !== 'string' && a.again,
        })
      })
      .catch(() => {
        if (live) setSight(old => ({ ...old, looking: false }))
      })
    return () => {
      live = false
      // Cut off in the middle: this revision has not been seen.
      if (!done) last.current = 0
      setSight(old => ({ ...old, looking: false }))
    }
  }, [room, rev])
  return sight
}
