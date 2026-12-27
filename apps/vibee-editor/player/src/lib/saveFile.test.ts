import { afterEach, describe, expect, it, vi } from 'vitest'

const app = vi.hoisted(() => ({
  on: false,
  downloadFile: vi.fn(),
  openLink: vi.fn(),
}))
vi.mock('./telegram', () => ({
  isTelegram: () => app.on,
  getWebApp: () => app,
}))
vi.mock('./s3Upload', () => ({
  uploadToS3: vi.fn(async () => 'https://app.t27.ai/api/files/ab/x.mp4'),
}))
vi.mock('./mediaUrl', () => ({ toAbsoluteUrl: (u: string) => u }))
import { needsPress, saveFile, saveUrl } from './saveFile'

const film = new Blob(['x'], { type: 'video/mp4' })
const AT = 'https://app.t27.ai/api/files/ab/x.mp4?download=1'
window.matchMedia = (() => ({ matches: false })) as never

describe('a file made in the browser', () => {
  afterEach(() => {
    app.on = false
    vi.clearAllMocks()
  })
  it('Telegram is given an address that comes as an attachment, and only after a press', async () => {
    app.on = true
    expect(needsPress()).toBe(true)
    expect(await saveFile(film, 'x.mp4')).toBe('saved')
    expect(app.downloadFile).toHaveBeenCalledWith({
      url: AT,
      file_name: 'x.mp4',
    })
  })
  it('an older Telegram opens the address instead', async () => {
    app.on = true
    app.downloadFile.mockImplementationOnce(() => {
      throw new Error('WebAppMethodUnsupported')
    })
    await saveFile(film, 'x.mp4')
    expect(app.openLink).toHaveBeenCalledWith(AT)
  })
  it('a computer needs no second press', () => {
    expect(needsPress()).toBe(false)
  })
  it('a file that has an address is not sent up again and is saved within the press', async () => {
    const { uploadToS3 } = await import('./s3Upload')
    app.on = true
    // Not awaited on purpose: the call is made before the press is over.
    void saveUrl('https://app.t27.ai/api/files/ab/x.mp4', 'v.mp4')
    expect(app.downloadFile).toHaveBeenCalledWith({
      url: AT,
      file_name: 'v.mp4',
    })
    expect(uploadToS3).not.toHaveBeenCalled()
  })
  it('outside of Telegram the address is pressed as an attachment', () => {
    const seen: string[] = []
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function (this: HTMLAnchorElement) {
        seen.push(this.href, this.download)
      })
    saveUrl('https://app.t27.ai/api/files/ab/x.mp4', 'v.mp4')
    expect(seen).toEqual([AT, 'v.mp4'])
    click.mockRestore()
  })
})
