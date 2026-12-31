import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { getDefaultStore } from 'jotai'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { HiveKey, HiveKeyAccount } from '@/lib/hiveKeys'

const api = vi.hoisted(() => vi.fn())
vi.mock('@/lib/apiFetch', () => ({ apiFetch: api }))
// The passport is closed here: its door is told apart in its own test below.
const passport = vi.hoisted(() => vi.fn())
vi.mock('@/lib/passport', () => ({ loadPassport: passport }))
vi.mock('@/config', () => ({ API_BASE: 'https://render.example.test' }))
vi.mock('@/atoms', async () => {
  const { atom } = await import('jotai')
  return {
    userAtom: atom<{ id: number } | null>({ id: 41 }),
    openLoginAtom: atom(null, () => {}),
    myProfileAtom: atom(null),
  }
})
vi.mock('@/hooks/useLanguage', async () => {
  const { translations } = await import('@/atoms/language')
  return {
    useLanguage: () => ({
      lang: 'ru',
      t: (key: string, args?: Record<string, unknown>) =>
        Object.entries(args ?? {}).reduce(
          (text, [name, value]) => text.replaceAll(`{${name}}`, String(value)),
          translations.ru[key] ?? key
        ),
    }),
  }
})

import HiveAccount from './HiveAccount'
import { userAtom } from '@/atoms'
import { HiveAccountLink } from '@/components/Profile/HiveAccountLink'
import { TelegramTabBar } from '@/components/Navigation/TelegramTabBar'
;(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true

const SECRET = 'fixture-made-up-key-never-real-WXYZ' // secret-guard-ok: made-up test fixture
const makeKey = (
  provider: HiveKey['provider'],
  more: Partial<HiveKey> = {}
): HiveKey => ({
  provider,
  mask: 'a1b2',
  state: 'ok',
  enabled: true,
  createdAt: '2026-12-28T10:00:00Z',
  checkedAt: '2026-12-28T10:00:00Z',
  ...more,
})
const makeAccount = (
  keys: HiveKey[] = [makeKey('nvidia')]
): HiveKeyAccount => ({
  keys,
  providers: [
    { id: 'nvidia', label: 'NVIDIA' },
    { id: 'zai', label: 'Z.ai (GLM)' },
    { id: 'kie', label: 'Kie' },
  ],
})
let container: HTMLDivElement
let root: Root

beforeEach(() => {
  api.mockReset()
  getDefaultStore().set(userAtom, { id: 41 } as never)
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})
afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})
const mount = () =>
  act(async () =>
    root.render(
      <MemoryRouter>
        <HiveAccount />
      </MemoryRouter>
    )
  )
const row = (provider: string) =>
  container.querySelector(`[data-provider="${provider}"]`)!
const button = (name: string, within: Element = container) =>
  [...within.querySelectorAll('button')].find(
    node => node.textContent === name
  )!
const submit = () =>
  act(async () =>
    container
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  )
const fill = (provider: string, secret: string) => {
  const form = container.querySelector('form')!
  ;(form.elements.namedItem('provider') as HTMLSelectElement).value = provider
  const input = form.elements.namedItem('apiKey') as HTMLInputElement
  input.value = secret
  return input
}

describe('my provider keys', () => {
  it('shows provider, mask, state and what the keys are used for', async () => {
    api.mockResolvedValue(
      makeAccount([makeKey('nvidia'), makeKey('zai', { state: 'refused' })])
    )
    await mount()
    expect(row('nvidia').textContent).toContain('NVIDIA')
    expect(row('nvidia').textContent).toContain('••••a1b2')
    expect(row('nvidia').textContent).toContain('Работает')
    expect(row('zai').textContent).toContain('Провайдер не принял ключ')
    expect(container.textContent).toContain('только для чата')
    expect(api).toHaveBeenCalledWith(
      'https://render.example.test/api/hive/keys',
      expect.objectContaining({ cache: 'no-store', credentials: 'omit' })
    )
  })

  it('sends a key once, keeps it nowhere and cannot be autofilled', async () => {
    api
      .mockResolvedValueOnce(makeAccount([]))
      .mockResolvedValueOnce({ key: makeKey('zai', { mask: 'WXYZ' }) })
    await mount()
    const input = fill('zai', SECRET)
    expect(input.type).toBe('password')
    expect(input.autocomplete).toBe('new-password')
    const before = JSON.stringify([localStorage, sessionStorage])
    await submit()
    expect(JSON.parse(api.mock.calls[1][1].body)).toEqual({
      provider: 'zai',
      apiKey: SECRET,
    })
    expect(input.value).toBe('')
    expect(container.innerHTML).not.toContain(SECRET)
    expect(JSON.stringify([localStorage, sessionStorage])).toBe(before)
    expect(row('zai').textContent).toContain('••••WXYZ')
  })

  it('clears a key the server rejected and shows only its own words', async () => {
    api
      .mockResolvedValueOnce(makeAccount([]))
      .mockRejectedValueOnce({ status: 400, message: SECRET, detail: SECRET })
    await mount()
    const input = fill('nvidia', SECRET)
    await submit()
    expect(input.value).toBe('')
    expect(container.innerHTML).not.toContain(SECRET)
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      'Ключ не сохранён'
    )
  })

  it('checks, turns off and, after a second tap, deletes', async () => {
    api
      .mockResolvedValueOnce(makeAccount())
      .mockResolvedValueOnce({
        key: makeKey('nvidia', { state: 'unreachable' }),
      })
      .mockResolvedValueOnce({ key: makeKey('nvidia', { enabled: false }) })
      .mockResolvedValueOnce({ deleted: 'nvidia' })
    await mount()
    await act(async () => button('Проверить', row('nvidia')).click())
    expect(row('nvidia').textContent).toContain('Провайдер не ответил')
    await act(async () => button('Отключить', row('nvidia')).click())
    expect(button('Включить', row('nvidia'))).toBeTruthy()
    await act(async () => button('Удалить', row('nvidia')).click())
    expect(api).toHaveBeenCalledTimes(3)
    await act(async () => button('Удалить навсегда', row('nvidia')).click())
    expect(api.mock.calls.slice(1).map(c => [c[0], c[1].method])).toEqual([
      ['https://render.example.test/api/hive/keys/nvidia/check', 'POST'],
      ['https://render.example.test/api/hive/keys/nvidia/disable', 'POST'],
      ['https://render.example.test/api/hive/keys/nvidia', 'DELETE'],
    ])
    expect(container.querySelector('[data-provider]')).toBeNull()
  })

  it('says the store is not set up and never reflects the server words', async () => {
    api.mockRejectedValue({
      status: 503,
      message: 'fixture-leaked-secret',
      code: 'fixture-leaked-secret',
    })
    await mount()
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      'Хранилище ключей на сервере не настроено'
    )
    expect(container.textContent).not.toContain('fixture-leaked-secret')
    expect(container.querySelector('form')).toBeNull()
    expect(button('Повторить')).toBeTruthy()
  })

  it('hides the previous person on a session change and ignores a late reply', async () => {
    let finishOld!: (value: { key: HiveKey }) => void
    api
      .mockResolvedValueOnce(makeAccount())
      .mockImplementationOnce(
        () =>
          new Promise(resolve => {
            finishOld = resolve
          })
      )
      .mockRejectedValueOnce({ status: 401 })
    await mount()
    await act(async () => button('Проверить', row('nvidia')).click())
    await act(async () => getDefaultStore().set(userAtom, null))
    await act(async () => finishOld({ key: makeKey('nvidia') }))
    expect(container.querySelector('[data-provider]')).toBeNull()
    expect(button('Войти')).toBeTruthy()
  })

  it('shows the way to the passport to whom the server opens it', async () => {
    passport.mockResolvedValueOnce({})
    await act(async () =>
      root.render(
        <MemoryRouter>
          <HiveAccountLink isOwn />
        </MemoryRouter>
      )
    )
    expect(container.querySelector('a')?.getAttribute('href')).toBe('/passport')
  })

  it('offers the profile entry only on the own profile without requiring club state', async () => {
    passport.mockRejectedValueOnce(new Error('closed'))
    await act(async () =>
      root.render(
        <MemoryRouter>
          <HiveAccountLink isOwn />
        </MemoryRouter>
      )
    )
    expect(container.querySelector('a')?.getAttribute('href')).toBe(
      '/game/account'
    )
    await act(async () =>
      root.render(
        <MemoryRouter>
          <HiveAccountLink isOwn={false} />
        </MemoryRouter>
      )
    )
    expect(container.querySelector('a')).toBeNull()
  })

  it('keeps a reachable account door in the game navigation without an overlay', async () => {
    await act(async () =>
      root.render(
        <MemoryRouter initialEntries={['/game/roadmap']}>
          <TelegramTabBar />
        </MemoryRouter>
      )
    )
    expect(
      container.querySelector('nav a[href="/game/account"]')?.textContent
    ).toContain('Мои ключи')
    expect(
      container
        .querySelector('a[href="/game/account"]')
        ?.getAttribute('aria-current')
    ).toBeNull()
  })

  it('does not add the game account shortcut to unrelated app screens', async () => {
    await act(async () =>
      root.render(
        <MemoryRouter initialEntries={['/feed']}>
          <TelegramTabBar />
        </MemoryRouter>
      )
    )
    expect(container.querySelector('a[href="/game/account"]')).toBeNull()
  })
})

describe('key screen states', () => {
  it('shows a server error (500) with a retry and never leaks details', async () => {
    api.mockRejectedValue({
      status: 500,
      message: 'internal-error-detail-leak-test',
      code: 'internal-error',
    })
    await mount()
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      'Сервис не ответил'
    )
    expect(container.textContent).not.toContain(
      'internal-error-detail-leak-test'
    )
    expect(button('Повторить')).toBeTruthy()
  })

  it('shows an unauthorized (401) error and stays without the key form', async () => {
    api.mockRejectedValue({
      status: 401,
      message: 'not-authenticated',
      code: 'auth',
    })
    await mount()
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      'Войдите, чтобы управлять своими ключами'
    )
    expect(container.querySelector('form')).toBeNull()
    expect(container.textContent).not.toContain('not-authenticated')
  })

  it('shows a network error without a server message', async () => {
    api.mockRejectedValue(new Error('NetworkError'))
    await mount()
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      'Сервис не ответил'
    )
    expect(button('Повторить')).toBeTruthy()
  })
})
