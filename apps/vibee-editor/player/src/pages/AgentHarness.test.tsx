// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as SPEC from '../../../packages/vibee-atoms/src/spec/tool-groups.gen'
import { MCP_CLIENTS, snippetFor } from '@/lib/mcpClients'
import { ToolGroups } from './AgentHarness'

// the call is recorded for the assertions below; the implementation reads the
// text only so the rules see the parameter used
const copied = vi.fn(async (text: string) => {
  void text
  return 'copied' as const
})
vi.mock('@/lib/copyText', () => ({ copyText: (t: string) => copied(t) }))
vi.mock('@/components/Header', () => ({ Header: () => null }))
let root: Root | null = null
let host: HTMLDivElement
;(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true
const cleanup = () => {
  act(() => root?.unmount())
  root = null
  host?.remove()
}
afterEach(() => {
  cleanup()
  copied.mockClear()
})
const card = (id: string) => host.querySelector(`[data-testid="group-${id}"]`)
const press = async (name: string) => {
  const found = [...host.querySelectorAll('button, input')].find(
    el => (el.getAttribute('aria-label') ?? el.textContent) === name
  )
  await act(async () => (found as HTMLElement).click())
}

const client = (id: string) => MCP_CLIENTS.find(c => c.id === id)!
const two = [
  { name: 't27-mail', url: 'https://x/mcp/mail' },
  { name: 't27-plan', url: 'https://x/mcp/plan' },
]

describe('settings for several groups', () => {
  it('Claude Code and Codex get one entry per group', () => {
    const claude = snippetFor(client('claude-code'), two, 'K')
    expect(claude.split('\n')).toHaveLength(2)
    expect(claude).toContain('--scope user t27-plan https://x/mcp/plan ')
    const codex = snippetFor(client('codex'), two, 'K')
    expect(codex).toContain('[mcp_servers.t27-mail]')
    expect(codex).toContain('[mcp_servers.t27-plan]')
  })
  it('a JSON file gets one object with both servers', () => {
    for (const [id, field] of [
      ['cursor', 'mcpServers'],
      ['claude-desktop', 'mcpServers'],
      ['vscode', 'servers'],
    ]) {
      const file = JSON.parse(snippetFor(client(id), two, 'K'))
      expect(Object.keys(file[field])).toEqual(['t27-mail', 't27-plan'])
    }
  })
})

describe('the cards of the groups', () => {
  const show = (admin: boolean) => {
    host = document.body.appendChild(document.createElement('div'))
    root = createRoot(host)
    act(() =>
      root!.render(
        <MemoryRouter>
          <ToolGroups
            lang="en"
            admin={admin}
            client={client('cursor')}
            secret="K"
            base="https://x/mcp"
          />
        </MemoryRouter>
      )
    )
  }
  it('shows the admin group to an admin only', () => {
    show(false)
    expect(card('ops')).toBeNull()
    cleanup()
    show(true)
    expect(card('ops')).toBeTruthy()
    expect(host.querySelectorAll('[data-testid^="group-"]')).toHaveLength(
      SPEC.GROUP_ID.length
    )
  })
  it('copies one group, or the chosen ones together', async () => {
    show(false)
    await press('Copy: Mail')
    expect(JSON.parse(copied.mock.calls[0][0]).mcpServers['t27-mail'].url).toBe(
      'https://x/mcp/mail'
    )
    await press('Mail')
    await press('Plan')
    await press('Copy the chosen (2)')
    expect(Object.keys(JSON.parse(copied.mock.calls[1][0]).mcpServers)).toEqual(
      ['t27-mail', 't27-plan']
    )
  })
})
