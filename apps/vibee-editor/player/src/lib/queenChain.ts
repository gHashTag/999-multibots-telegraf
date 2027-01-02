/** The golden chain from the server (automation/room-queen.t27, render src/rooms/queen.ts). */
import { useCallback, useEffect, useState } from 'react'
import { ask, at } from '@/lib/rooms'
import {
  ROOM,
  ROUTE,
} from '../../../packages/vibee-atoms/src/spec/room-queen.gen'
import type { Chain } from '../../../packages/vibee-atoms/src/room-queen'

const PATH = `${at(ROOM)}/${ROUTE}`

/** `beat` grows with the talk: when she spoke, the chain moved. */
export function useChain(beat: number) {
  const [chain, setChain] = useState<Chain | null>(null)
  const [state, setState] = useState<'' | 'looking' | 'early'>('')
  useEffect(() => {
    let live = true
    void ask<{ chain: Chain | null }>(PATH).then(a => {
      if (live && typeof a !== 'string') setChain(a.chain)
    })
    return () => {
      live = false
    }
  }, [beat])
  const look = useCallback(async () => {
    setState('looking')
    const a = await ask<{ chain: Chain | null; done: string }>(PATH, {
      do: 'look',
    })
    if (typeof a !== 'string') setChain(a.chain)
    setState(typeof a !== 'string' && a.done === 'not due' ? 'early' : '')
  }, [])
  return { chain, state, look }
}
