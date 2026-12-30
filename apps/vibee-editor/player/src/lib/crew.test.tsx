import { act, useEffect } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useCrew } from './crew'

/*
 * THE PICKER'S KNOWING (chat-studio.t27 v5): the crew is TRI, Hermes, DSH
 * and UCZENIY. The GET /api/crew answer carries all three behind-the-server
 * flags; the app must map `scientist.awake` too -- a picker that forgets
 * him shows asleep an agent that is standing right there, and Chat's send
 * gate (awake[crew]) refuses a line he would answer.
 */
;(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true

vi.mock('@/config', async (importOriginal: () => Promise<object>) => ({
  ...(await importOriginal()),
  API_BASE: '',
}))

let host: HTMLDivElement
let root: Root
let seen: Record<string, unknown> | null = null

function Probe(): React.JSX.Element | null {
  const { awake } = useCrew(true)
  useEffect(() => {
    seen = { ...awake }
  })
  return null
}

beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  seen = null
  vi.unstubAllGlobals()
})

const answer = (crew: Record<string, { awake: boolean }>): void => {
  vi.stubGlobal(
    'fetch',
    async () =>
      ({
        ok: true,
        json: async () => ({ ok: true, crew }),
      }) as unknown as Response
  )
}

const settle = async (): Promise<void> => {
  await act(async () => {
    root.render(<Probe />)
    await new Promise(r => setTimeout(r, 0))
  })
}

describe('the crew hook knows the scientist', () => {
  it('maps scientist.awake from the status the render service carries', async () => {
    answer({
      hermes: { awake: true },
      dsh: { awake: false },
      scientist: { awake: true },
    })
    await settle()
    expect(seen).toEqual({
      tri: true,
      hermes: true,
      dsh: false,
      scientist: true,
    })
  })

  it('a status without the scientist field leaves him asleep, not shown awake', async () => {
    answer({ hermes: { awake: true }, dsh: { awake: true } })
    await settle()
    expect(seen?.scientist).toBe(false)
  })
})
