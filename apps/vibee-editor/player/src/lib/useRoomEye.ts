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
  saved: boolean
): Sight {
  const [sight, setSight] = useState(BLIND)
  const before = useRef<EyeShot[]>([])
  const last = useRef(0)
  const page = useRef(project)
  useEffect(() => {
    page.current = project
  })
  const rev = saved ? (project.rev ?? 0) : 0
  useEffect(() => {
    if (!rev || rev === last.current) return
    let live = true
    last.current = rev
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the look starts here and its end fills the state
    setSight(old => ({ ...old, looking: true, mending: false }))
    void lookAt(page.current, before.current)
      .then(async shots => {
        if (!live) return
        before.current = shots
        setSight(old => ({ ...old, shots }))
        const a = await sendLook(room, rev, shots)
        if (!live) return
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
    }
  }, [room, rev])
  return sight
}
