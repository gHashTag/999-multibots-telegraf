/* cyrillic-ok-file: the messages people write */
import { Blob as NodeBlob } from 'node:buffer'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'

const jobs: { task: string; lang: string }[] = []
vi.mock('../vendor/t27-chat/lib/homeAgent', async real => ({
  ...(await real<object>()),
  findDoor: async () => ({ door: 'none', up: {} }),
  run: async (job: { task: string; lang: 'ru' | 'en' }) => {
    jobs.push(job)
    const word = job.lang === 'ru' ? 'Чай' : 'Tea'
    const slides = [1, 2, 3].map(i => ({
      head: `${word} ${i}`,
      text: `${word} ${word} ${i}.`,
    }))
    const text = JSON.stringify({ title: word, slides })
    return { text, model: 'recorded', rung: '', sources: [] }
  },
}))

import { useStudio } from '../lib/studio'

describe('a change to the deck is written in the language it asks for', () => {
  it('a Russian deck asked for in English is asked of the model in English', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    // jsdom's Blob has no stream(); a deck is packed through one.
    vi.stubGlobal('Blob', NodeBlob)
    vi.stubGlobal('fetch', async () => new Response('{}', { status: 404 }))
    // The hook may only run inside the component, and the rules forbid
    // reassigning an outer variable during render, so every render pushes its
    // return into a box and the test reads the LAST one — the same value the
    // reassignment used to hold at every step.
    const capturedRef: ReturnType<typeof useStudio>[] = []
    const Probe = () => {
      capturedRef.push(useStudio('language-test', 'en', 'fast'))
      return null
    }
    const root = createRoot(document.createElement('div'))
    act(() => root.render(<Probe />))
    const latest = () => capturedRef[capturedRef.length - 1]!
    const say = async (words: string) => {
      await act(async () => latest().send(words, 'deck', 0))
      await vi.waitFor(() => expect(latest().busy).toBe(false))
    }
    await say('Сделай презентацию про чай, 4 слайда')
    await vi.waitFor(() => expect(latest().items[0]?.deck?.lang).toBe('ru'))
    await say('translate it to English')
    await vi.waitFor(() =>
      expect(jobs.some(j => j.task === 'revise')).toBe(true)
    )
    expect(jobs.find(j => j.task === 'revise')!.lang).toBe('en')
    await vi.waitFor(() => expect(latest().items[0].deck?.lang).toBe('en'))
    act(() => root.unmount())
  })
})
