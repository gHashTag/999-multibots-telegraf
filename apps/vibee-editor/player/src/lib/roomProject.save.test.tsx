/** Saving a room project: what the server is told about the revision. */
import { act, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { useRoomProject } from './roomProject'

const seen = {
  ok: true,
  room: { id: 'r', name: 'R' },
  project: { rev: 7, entry: 'index.html', files: { 'index.html': '<p>7</p>' } },
  apps: [],
  history: [],
}
type Hook = ReturnType<typeof useRoomProject>
const open = async () => {
  const result = {} as { current: Hook }
  const Probe = () => {
    const now = useRoomProject('r')
    useEffect(() => {
      result.current = now
    })
    return null
  }
  const root = createRoot(document.createElement('div'))
  await act(async () => root.render(<Probe />))
  await vi.waitFor(() => expect(result.current.project.rev).toBe(7))
  return result
}
const serve = (status: object) => {
  const sent: { rev: number; files: Record<string, string> }[] = []
  vi.stubGlobal('fetch', async (_: string, init?: RequestInit) => {
    if (init?.method !== 'POST') return Response.json(seen)
    sent.push(JSON.parse(String(init.body)))
    return Response.json(status)
  })
  return sent
}
beforeAll(() => vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true))
afterEach(() => vi.unstubAllGlobals())

describe('saving the project of a room', () => {
  it('a reset is saved over the revision it was made from', async () => {
    const sent = serve({ ok: true, project: { ...seen.project, rev: 8 } })
    const result = await open()
    act(() => result.current.reset())
    await act(async () => void (await result.current.save()))
    expect(sent[0].rev).toBe(7)
    expect(sent[0].files['index.html']).toContain('box-sizing')
  })
  it('newer work of somebody else is announced and nothing typed is lost', async () => {
    serve({ ok: false, error: 'newer' })
    const result = await open()
    act(() => result.current.edit('index.html', 'mine'))
    await act(async () => void (await result.current.save()))
    expect(result.current.newer).toBe(true)
    expect(result.current.dirty).toBe(true)
    expect(result.current.project.files['index.html']).toBe('mine')
  })
})
