import { useCallback, useEffect, useState } from 'react'
import { API_BASE } from '@/config'
import { authHeaders } from '@/lib/apiFetch'
import type { CrewId } from '../../../packages/vibee-atoms/src/chat-studio'

/**
 * HERMES AND DSH, FROM THE APP (render src/crew/routes.ts). They live on the
 * server with its files and its shell, so the door opens to admins only; for
 * anyone else, or while one of them is down, the picker shows it asleep. TRI is
 * the app's own agent and is always there.
 */
export type Awake = Record<CrewId, boolean>
const ALONE: Awake = { tri: true, hermes: false, dsh: false }

export function useCrew(on: boolean): Awake {
  const [awake, setAwake] = useState<Awake>(ALONE)
  useEffect(() => {
    if (!on) return
    let live = true
    fetch(`${API_BASE}/api/crew`, { headers: authHeaders() })
      .then(r => (r.ok ? r.json() : null))
      .then((a: { crew?: Record<string, { awake: boolean }> } | null) => {
        if (live && a?.crew)
          setAwake({
            tri: true,
            hermes: a.crew.hermes?.awake === true,
            dsh: a.crew.dsh?.awake === true,
          })
      })
      .catch(() => {
        // No door is the same as nobody behind it.
      })
    return () => {
      live = false
    }
  }, [on])
  return awake
}

/** One line to one of them. Null: it did not answer. */
export function useAskCrew() {
  return useCallback(
    async (agent: CrewId, text: string): Promise<string | null> => {
      try {
        const r = await fetch(`${API_BASE}/api/crew`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders() },
          body: JSON.stringify({ agent, text }),
        })
        const a = (await r.json()) as { ok?: boolean; text?: string }
        return a.ok && a.text ? a.text : null
      } catch {
        return null
      }
    },
    []
  )
}
