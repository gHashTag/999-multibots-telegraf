import { afterEach, describe, expect, it, vi } from 'vitest'
import { copyText } from './copyText'

const api = (writeText: () => Promise<void>) =>
  vi.stubGlobal('navigator', { clipboard: { writeText } })
const command = (run: () => boolean) =>
  Object.assign(document, { execCommand: vi.fn(run) })

afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('copyText', () => {
  it('copies the exact text where the clipboard API refuses', async () => {
    let seen = ''
    api(() => Promise.reject(new Error('denied')))
    command(() => {
      seen = document.querySelector('textarea')!.value
      return true
    })
    expect(await copyText('a "b"\nc')).toBe('copied')
    expect(seen).toBe('a "b"\nc')
    expect(document.querySelector('textarea')).toBeNull()
  })

  it('falls to the API when the old command refuses', async () => {
    const write = vi.fn(() => Promise.resolve())
    api(write)
    command(() => false)
    expect(await copyText('x')).toBe('copied')
    expect(write).toHaveBeenCalledWith('x')
  })

  it('selects the text on the page when both refuse, and says so', async () => {
    api(() => Promise.reject(new Error('denied')))
    command(() => {
      throw new Error('blocked')
    })
    document.body.innerHTML = '<pre>the command</pre>'
    expect(await copyText('the command', document.querySelector('pre'))).toBe(
      'selected'
    )
    expect(getSelection()!.toString()).toBe('the command')
  })
})
