import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { onLanded } from '@/lib/commons'
import { ChatParts } from './ChatParts'
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let root: Root
let box: HTMLElement
const render = (ui: React.ReactElement) => act(() => root.render(ui))
const settle = () => act(() => new Promise<void>(r => setTimeout(r, 10)))
const button = (name: string) =>
  [...box.querySelectorAll('button')].find(
    b =>
      (b.getAttribute('aria-label') ??
        b.querySelector('span')?.textContent ??
        b.textContent) === name
  )
const open = async (name: string) => {
  const b = button(name)
  if (!b) throw new Error(`no button ${name}`)
  act(() => b.click())
  await settle()
}

let asked: { url: string; body?: Record<string, unknown> }[] = []
let answer: (url: string, body?: object) => object = () => ({})
beforeEach(() => {
  asked = []
  box = document.body.appendChild(document.createElement('div'))
  root = createRoot(box)
  vi.stubGlobal('fetch', async (url: string, init?: { body?: string }) => {
    const body = init?.body ? JSON.parse(init.body) : undefined
    asked.push({ url: String(url), body })
    return Response.json(answer(String(url), body))
  })
})
afterEach(() => {
  act(() => root.unmount())
  box.remove()
  vi.unstubAllGlobals()
})
describe('the parts of a chat in its sidebar', () => {
  it('has every section and reads none until one is opened', () => {
    render(<ChatParts lang="en" room="r" />)
    for (const name of [
      'Screens',
      'Logic',
      'Skills',
      'Crons',
      'Agents',
      'Functions',
      'Tools',
      'Providers',
    ])
      expect(button(name), name).toBeTruthy()
    expect(asked).toEqual([])
  })
  it('connects an agent under the name of the client', async () => {
    let on = false
    answer = (_u, body) => {
      if (body) on = true
      return {
        ok: true,
        chooses: true,
        attached: on ? [{ part: 'agents', id: 'blogger', name: 'Mira' }] : [],
        rows: [
          {
            id: 'blogger',
            name: 'Blogger',
            note: '',
            fits: true,
            attached: on,
          },
          { id: 'job', name: 'Job', note: '', fits: false },
        ],
      }
    }
    render(<ChatParts lang="en" room="r" />)
    await open('Agents')
    const field = box.querySelector<HTMLInputElement>(
      '[aria-label="Name under your brand"]'
    )!
    act(() => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value'
      )!.set!.call(field, 'Mira')
      field.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(button('Connect: Job')).toBeUndefined()
    await open('Connect: Blogger')
    expect(button('Disconnect: Mira')).toBeTruthy()
    expect(asked[1].url).toMatch(/\/api\/rooms\/r\/parts$/)
    expect(asked[1].body).toEqual({
      do: 'attach',
      part: 'agents',
      id: 'blogger',
      name: 'Mira',
    })
  })
  it('a member sees and has nothing to press', async () => {
    answer = () => ({
      ok: true,
      chooses: false,
      attached: [],
      rows: [{ id: 'x', name: 'Tone', note: '', fits: true, attached: true }],
    })
    render(<ChatParts lang="en" room="r" />)
    await open('Skills')
    expect(box.textContent).toContain('Tone')
    expect(button('Connect: Tone')).toBeUndefined()
    expect(button('Disconnect: Tone')).toBeUndefined()
  })
  it('a job is started only after a yes', async () => {
    answer = () => ({
      ok: true,
      chooses: true,
      attached: [],
      rows: [{ id: 'a/b', name: 'nightly', note: '', fits: true, runs: true }],
    })
    const yes = vi.fn(() => false)
    vi.stubGlobal('confirm', yes)
    render(<ChatParts lang="en" room="r" />)
    await open('Crons')
    expect(box.textContent).toContain('nightly')
    await open('Run: nightly')
    const presses = () => asked.filter(a => a.body)
    expect(presses()).toHaveLength(0)
    yes.mockReturnValue(true)
    await open('Run: nightly')
    expect(box.textContent).toContain('Started: nightly')
    expect(presses()[0].body).toMatchObject({ do: 'run', id: 'a/b' })
  })
  it('says why a list is closed', async () => {
    answer = () => ({ ok: false, error: 'admins_only' })
    render(<ChatParts lang="en" room={null} />)
    await open('Functions')
    expect(box.textContent).toContain('For administrators only')
    expect(asked.at(-1)?.url).toMatch(/\/api\/rooms\?parts=functions&lang=en$/)
  })
  it('a screen of somebody else is taken into the project with its author named', async () => {
    const landed = vi.fn()
    const off = onLanded(landed)
    answer = (_u, body) =>
      body
        ? { ok: true, path: 'screen-7.html' }
        : {
            ok: true,
            rows: [
              {
                n: 7,
                name: 'Menu',
                note: 'a list',
                by: 'Ann',
                size: 9,
                taken: 2,
                from: { name: 'List', by: 'Bob' },
                mine: false,
              },
            ],
          }
    render(<ChatParts lang="en" room="r" />)
    await open('Screens')
    expect(box.textContent).toContain('by Ann')
    expect(box.textContent).toContain('made from "List" by Bob')
    expect(button('Take back: Menu')).toBeUndefined()
    await open('Take into the project: Menu')
    expect(asked.find(a => a.body)?.body).toEqual({
      do: 'take',
      kind: 'screens',
      n: 7,
    })
    expect(landed).toHaveBeenCalledWith('screen-7.html')
    off()
  })
})
