import { act, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CrewEvent } from '../../../../packages/vibee-atoms/src/agent-run'
import * as crew from '@/lib/crew'
import { WorkLog } from './RunCard'
;(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true

const host = document.body.appendChild(document.createElement('div'))
let root = createRoot(host)
const render = (node: ReactNode) => act(() => root.render(node))
const at = (id: string) => host.querySelector(`[data-testid="${id}"]`)!
afterEach(() => {
  act(() => root.unmount())
  root = createRoot(host)
})

const events: CrewEvent[] = [
  { ev: 'tool', id: '1', tool: 'read', kind: 'read', what: 't27/README.md' },
  { ev: 'done', id: '1', ok: true, exit: null, tail: 'T27', cut: 0 },
  { ev: 'tool', id: '2', tool: 'bash', kind: 'command', what: 'zig build' },
  { ev: 'done', id: '2', ok: false, exit: 1, tail: 'boom', cut: 7 },
  {
    ev: 'diff',
    repo: 't27',
    commit: 'a'.repeat(40),
    branch: 'crew/0123456789ab',
    blocked: '',
    cut: 1,
    files: [
      { path: 'a.t27', plus: 3, minus: 1, patch: '+x', cut: false },
      { path: 'big.bin', plus: 0, minus: 0, patch: '', cut: true },
    ],
  },
]

describe('what the agent did, in the talk', () => {
  it('is one line that names the last step, the rest behind it', () => {
    render(<WorkLog events={events.slice(0, 3)} lang="en" running />)
    const line = at('work-log').querySelector('summary')!
    expect(line.textContent).toContain('Command')
    expect(line.textContent).toContain('zig build')
    expect(at('work-log').hasAttribute('open')).toBe(false)
    render(<WorkLog events={events} lang="en" running={false} />)
    expect(at('work-log').textContent).toContain('exit 1')
    expect(at('work-log').textContent).toContain('7 earlier lines not shown')
  })

  it('shows the diff as a card and says plainly that GitHub is not connected', async () => {
    const open = vi
      .spyOn(crew, 'openPr')
      .mockResolvedValue({ error: 'not connected' })
    render(<WorkLog events={events} lang="en" running={false} />)
    const card = at('work-diff')
    expect(card.textContent).toContain('a.t27+3−1')
    expect(card.textContent).toContain('big.bin')
    expect(card.textContent).toContain('1 files are not shown whole')
    await act(async () => card.querySelector('button')!.click())
    expect(card.textContent).toContain('GitHub is not connected')
    expect(open).toHaveBeenCalledWith('0123456789ab', 't27', 'a'.repeat(40))
  })

  it('gives a new commit a new press, and no press to what cannot be sent', async () => {
    const open = vi
      .spyOn(crew, 'openPr')
      .mockResolvedValue({ url: 'https://x' })
    open.mockClear()
    const [diff] = events.slice(-1) as Extract<CrewEvent, { ev: 'diff' }>[]
    render(<WorkLog events={[diff]} lang="en" running={false} />)
    await act(async () => at('work-diff').querySelector('button')!.click())
    expect(at('work-diff').querySelector('a')).toBeTruthy()
    render(
      <WorkLog
        events={[{ ...diff, commit: 'b'.repeat(40) }]}
        lang="en"
        running={false}
      />
    )
    expect(at('work-diff').querySelector('a')).toBeNull()
    expect(at('work-diff').querySelector('button')).toBeTruthy()
    render(
      <WorkLog
        events={[{ ...diff, blocked: 'secret' }]}
        lang="en"
        running={false}
      />
    )
    expect(at('work-diff').querySelector('button')).toBeNull()
    expect(at('work-diff').textContent).toContain('holds a secret')
  })

  it('is nothing when there was nothing', () => {
    render(<WorkLog lang="en" running />)
    expect(host.innerHTML).toBe('')
  })
})
