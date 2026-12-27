import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useNavigationType,
  type InitialEntry,
} from 'react-router-dom'
import { Provider } from 'jotai'
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

/**
 * Spec: t27 specs/automation/crm-client-workspace.t27
 *
 * A CLIENT THREAD NEVER MIXES WITH THE OWNER'S OWN THREAD.
 *
 * The complaint that started this: every client's conversation landed in one
 * place. So the properties tested here are the seams where mixing could
 * happen -- the history read, the chat request, the clear, and the browser
 * storage -- and, on the other side, that `/chat` sends exactly what it sent
 * before this feature existed.
 */

vi.mock('@/hooks/useLanguage', () => ({
  useLanguage: () => ({
    t: (key: string, vars?: Record<string, unknown>) =>
      vars ? `${key}:${Object.values(vars).join(',')}` : key,
  }),
}))
// The header drags half the app behind it and has nothing to say here.
vi.mock('@/components/Header', () => ({ Header: () => null }))
vi.mock('@/components/Chat/ChatAssets', () => ({
  ChatAssets: ({ text }: { text: string }) => <span>{text}</span>,
}))
vi.mock('@/lib/apiFetch', () => ({
  authHeaders: () => new Headers({ 'X-Telegram-Init-Data': 'signed' }),
  apiFetch: async (url: string, init?: RequestInit) =>
    (await fetch(url, init)).json(),
}))
vi.mock('@/config', async () => ({
  ...(await vi.importActual<Record<string, unknown>>('@/config')),
  API_BASE: 'https://api.example.test',
}))
;(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true

import { editorStore } from '@/atoms/Provider'
import {
  agentMessagesAtom,
  agentMessagesAtomFor,
  clientThreadStorageKey,
} from '@/atoms/agentChat'
import { STORAGE_KEYS } from '@vibee/atoms'

const CLIENT = '435572800'

interface Seen {
  method: string
  url: string
  body: unknown
}
let seen: Seen[] = []

/** One NDJSON chunk the way the server streams it. */
function stream(lines: string[]) {
  const bytes = new TextEncoder().encode(lines.map(s => `${s}\n`).join(''))
  let given = false
  return {
    ok: true,
    status: 200,
    body: {
      getReader: () => ({
        read: async () =>
          given
            ? { done: true, value: undefined }
            : ((given = true), { done: false, value: bytes }),
      }),
    },
  }
}

function serve(history: Array<{ role: string; content: string }> = []) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      const body = init?.body ? JSON.parse(String(init.body)) : undefined
      seen.push({ method, url: String(url), body })
      if (url.includes('/api/agent/history')) {
        if (method === 'DELETE')
          return { ok: true, json: async () => ({ ok: true }) }
        return { ok: true, json: async () => ({ messages: history }) }
      }
      if (url.includes('/api/agent/chat')) {
        return stream(['{"тип":"текст","текст":"ok"}']) // cyrillic-ok: server keys
      }
      if (url.includes('/mcp') || url.includes('/api/tokens')) {
        return { ok: true, json: async () => ({}) }
      }
      return { ok: false, status: 404, json: async () => ({}) }
    })
  )
}

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  seen = []
  localStorage.clear()
  editorStore.set(agentMessagesAtom, [])
  editorStore.set(agentMessagesAtomFor(CLIENT), [])
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.unstubAllGlobals()
})

async function draw(path: string) {
  const { default: ChatPage } = await import('./Chat')
  await act(async () => {
    root.render(
      <Provider store={editorStore}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/chat" element={<ChatPage />} />
            <Route path="/crm/:clientId/chat" element={<ChatPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>
    )
  })
  await act(async () => {
    await new Promise(r => setTimeout(r, 0))
  })
}

const settle = () =>
  act(async () => {
    await new Promise(r => setTimeout(r, 0))
  })

function type(text: string) {
  const input = host.querySelector<HTMLTextAreaElement>('textarea.chat-input')!
  const setter = Object.getOwnPropertyDescriptor(
    HTMLTextAreaElement.prototype,
    'value'
  )!.set!
  setter.call(input, text)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

/*
 * The page is imported ONCE, before any test is timed: the module graph
 * costs seconds, and paying it inside whichever test draws first made this
 * file fail by MACHINE LOAD rather than by code (Crm.test.tsx, 25.09.2026).
 */
beforeAll(async () => {
  await import('./Chat')
}, 60_000)

describe('the thread about a client', () => {
  it('reads history with ?client=, sends body.client, clears with ?client=', async () => {
    serve()
    await draw(`/crm/${CLIENT}/chat`)

    const historyGet = seen.find(
      s => s.method === 'GET' && s.url.includes('/api/agent/history')
    )!
    expect(historyGet.url).toContain(`client=${CLIENT}`)
    expect(historyGet.url).toContain('limit=100')

    // Send one message.
    await act(async () => {
      type('what next')
    })
    const send = host.querySelector<HTMLButtonElement>('button.send-btn')!
    await act(async () => {
      send.click()
    })
    await settle()
    const post = seen.find(
      s => s.method === 'POST' && s.url.includes('/api/agent/chat')
    )!
    expect(post).toBeDefined()
    expect((post.body as { client?: string }).client).toBe(CLIENT)
    expect((post.body as { surface?: string }).surface).toBe('miniapp')
    // The agent is told what the owner sees beside the chat (spec v5): under
    // the Assistant, the six client widgets and nothing of a specialist's.
    const widgets = (post.body as { widgets?: Record<string, unknown> }).widgets
    expect(widgets?.shown).toEqual([
      'moves',
      'group',
      'soul',
      'package',
      'plan',
      'history',
    ])
    expect(widgets?.open).toBe('moves')
    expect(widgets).not.toHaveProperty('content')
    expect(widgets).not.toHaveProperty('templates')

    // Start over: only this thread is cleared.
    const reset = [
      ...host.querySelectorAll<HTMLButtonElement>('button.chat-reset'),
    ][0]
    expect(reset).toBeDefined()
    await act(async () => {
      reset.click()
    })
    await settle()
    const del = seen.find(s => s.method === 'DELETE')!
    expect(del.url).toContain('/api/agent/history?client=' + CLIENT)
  })

  it('names the client and offers the way back to their page', async () => {
    serve()
    await draw(`/crm/${CLIENT}/chat`)
    expect(host.textContent).toContain(`crm.client.chat.title:${CLIENT}`)
    const back = host.querySelector<HTMLAnchorElement>('a.chat-client__back')!
    expect(back.getAttribute('href')).toBe(`/crm/${CLIENT}`)
    // The greeting is the client one, not the self one.
    expect(host.textContent).toContain(`crm.client.chat.welcome:${CLIENT}`)
  })

  /*
   * A NAME, NOT A NUMBER (tick 6). The top row said "Conversation about
   * client 900000113"; on a phone it was cut to "Conversation about cli…"
   * and named nobody. Once the card beside the conversation has read the
   * profile, the row says who it is (Telegram's own chat header does).
   */
  it('names the client by name once the card has read it', async () => {
    serve()
    const answer = fetch
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (String(url).endsWith('/mcp')) {
          const tool = JSON.parse(String(init?.body)).params?.name
          if (tool === 'crm_client_profile')
            return {
              ok: true,
              status: 200,
              json: async () => ({
                jsonrpc: '2.0',
                id: 1,
                result: {
                  structuredContent: { telegram_id: CLIENT, client: 'Anna V.' },
                },
              }),
            }
        }
        return answer(url, init)
      })
    )
    await draw(`/crm/${CLIENT}/chat`)
    await act(async () => {
      await new Promise(r => setTimeout(r, 0))
    })
    expect(host.querySelector('.chat-client__title')?.textContent).toBe(
      'Anna V.'
    )
  })

  /*
   * THE BACK LOOP (tick 6). Opened from anywhere but the card, "to the
   * client" pushed the card, whose Back (a real history step since tick 4)
   * returned to this chat: chat, card, chat, card, and never the list.
   * Now it takes the chat's place, so the card's Back leaves both.
   */
  describe('"to the client"', () => {
    function CardProbe() {
      const navigate = useNavigate()
      return (
        <button className="probe-card" onClick={() => navigate(-1)}>
          {useNavigationType()}
        </button>
      )
    }
    function Where() {
      return <p className="probe-at">{useLocation().pathname}</p>
    }

    async function drawFrom(
      entries: InitialEntry[],
      link = 'a.chat-client__back'
    ) {
      const { default: ChatPage } = await import('./Chat')
      await act(async () => {
        root.render(
          <Provider store={editorStore}>
            <MemoryRouter
              initialEntries={entries}
              initialIndex={entries.length - 1}
            >
              <Where />
              <Routes>
                <Route path="/threads" element={null} />
                <Route path="/crm/:clientId" element={<CardProbe />} />
                <Route path="/crm/:clientId/chat" element={<ChatPage />} />
              </Routes>
            </MemoryRouter>
          </Provider>
        )
      })
      await act(async () => {
        await new Promise(r => setTimeout(r, 0))
      })
      await act(async () => {
        host.querySelector<HTMLAnchorElement>(link)!.click()
      })
    }
    const at = () => host.querySelector('.probe-at')?.textContent

    it('from elsewhere, the card replaces the chat and its Back leaves both', async () => {
      serve()
      await drawFrom(['/threads', `/crm/${CLIENT}/chat`])
      expect(at()).toBe(`/crm/${CLIENT}`)
      expect(host.querySelector('.probe-card')?.textContent).toBe('REPLACE')
      await act(async () => {
        host.querySelector<HTMLButtonElement>('.probe-card')!.click()
      })
      expect(at()).toBe('/threads')
    })

    it('from the card, it steps back to that card', async () => {
      serve()
      await drawFrom([
        `/crm/${CLIENT}`,
        {
          pathname: `/crm/${CLIENT}/chat`,
          state: { backTo: `/crm/${CLIENT}` },
        },
      ])
      expect(at()).toBe(`/crm/${CLIENT}`)
      expect(host.querySelector('.probe-card')?.textContent).toBe('POP')
    })

    // Tick 7: tick 6 fixed the top row's link and missed the card's own
    // "open the card" link beside the conversation -- the same loop.
    it('the card beside the chat opens the client the same way', async () => {
      serve()
      await drawFrom(
        ['/threads', `/crm/${CLIENT}/chat`],
        `a.chat-aside__link[href="/crm/${CLIENT}"]`
      )
      expect(at()).toBe(`/crm/${CLIENT}`)
      expect(host.querySelector('.probe-card')?.textContent).toBe('REPLACE')
    })
  })

  /*
   * THE NAME AT ONCE (tick 7). The row waited for the card beside it, and
   * the card waited for the slowest of its seven reads: about a second of
   * "Conversation about 900000113" on every visit. The card page already
   * knows the name and hands it over; the card beside shows each read as
   * it answers.
   */
  it('shows the name the card page handed over, before any read answers', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise(() => {}))
    )
    const { default: ChatPage } = await import('./Chat')
    await act(async () => {
      root.render(
        <Provider store={editorStore}>
          <MemoryRouter
            initialEntries={[
              {
                pathname: `/crm/${CLIENT}/chat`,
                state: { backTo: `/crm/${CLIENT}`, name: 'Anna V.' },
              },
            ]}
          >
            <Routes>
              <Route path="/crm/:clientId/chat" element={<ChatPage />} />
            </Routes>
          </MemoryRouter>
        </Provider>
      )
    })
    expect(host.querySelector('.chat-client__title')?.textContent).toBe(
      'Anna V.'
    )
  })

  it('names the client while a slower read of the card is still out', async () => {
    serve()
    const answer = fetch
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (String(url).endsWith('/mcp')) {
          const tool = JSON.parse(String(init?.body)).params?.name
          if (tool === 'crm_client_timeline') return new Promise(() => {})
          if (tool === 'crm_client_profile')
            return {
              ok: true,
              status: 200,
              json: async () => ({
                jsonrpc: '2.0',
                id: 1,
                result: {
                  structuredContent: { telegram_id: CLIENT, client: 'Anna V.' },
                },
              }),
            }
        }
        return answer(url, init)
      })
    )
    await draw(`/crm/${CLIENT}/chat`)
    await settle()
    expect(host.querySelector('.chat-client__title')?.textContent).toBe(
      'Anna V.'
    )
  })

  it('keeps its messages under its own storage key, apart from the self thread', async () => {
    serve([
      { role: 'user', content: 'ClientThreadOnly' },
      { role: 'assistant', content: 'yes' },
    ])
    await draw(`/crm/${CLIENT}/chat`)
    expect(host.textContent).toContain('ClientThreadOnly')

    const key = clientThreadStorageKey(CLIENT)
    expect(key).toBe(`${STORAGE_KEYS.agentChat}:client:${CLIENT}`)
    expect(key).not.toBe(STORAGE_KEYS.agentChat)
    expect(String(localStorage.getItem(key))).toContain('ClientThreadOnly')
    // The self thread's storage does not carry the client's turns.
    expect(
      String(localStorage.getItem(STORAGE_KEYS.agentChat) ?? '')
    ).not.toContain('ClientThreadOnly')
    expect(editorStore.get(agentMessagesAtom)).toEqual([])
  })
})

describe('the self thread is untouched', () => {
  it('/chat reads and sends without any client parameter, and deletes nothing', async () => {
    serve()
    await draw('/chat')
    const historyGet = seen.find(
      s => s.method === 'GET' && s.url.includes('/api/agent/history')
    )!
    expect(historyGet.url).toBe(
      'https://api.example.test/api/agent/history?limit=100'
    )
    expect(host.querySelector('.chat-client')).toBeNull()

    await act(async () => {
      type('hello')
    })
    await act(async () => {
      host.querySelector<HTMLButtonElement>('button.send-btn')!.click()
    })
    await settle()
    const post = seen.find(
      s => s.method === 'POST' && s.url.includes('/api/agent/chat')
    )!
    expect(post.body).not.toHaveProperty('client')
    expect(post.body).not.toHaveProperty('widgets')

    // Owner, 2026-12-27: "chats are not saved". The button beside "+ New chat"
    // deleted the history here; a new chat leaves the old one in the list.
    expect(host.querySelector('button.chat-reset')).toBeNull()
    expect(seen.some(s => s.method === 'DELETE')).toBe(false)
  })
})
