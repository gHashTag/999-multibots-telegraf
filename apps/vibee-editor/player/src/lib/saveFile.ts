import { getWebApp, isTelegram } from './telegram'
import { uploadToS3 } from './s3Upload'
import { toAbsoluteUrl } from './mediaUrl'

/** The device hands a file over only right after a press; a film ends long after it. */
export const needsPress = (): boolean =>
  isTelegram() || window.matchMedia('(pointer: coarse)').matches

export type Saved = 'shared' | 'saved' | 'refused'

const telegramApp = () =>
  getWebApp() as unknown as {
    downloadFile?: (p: { url: string; file_name: string }) => void
    openLink?: (url: string) => void
  } | null

const pressLink = (url: string, name: string) => {
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
}

/**
 * A FILE THAT ALREADY HAS AN ADDRESS. Nothing is awaited: a press that waits
 * for the bytes is no press any more on a phone, and Telegram takes the address
 * as it is, without the file going up a second time.
 */
export function saveUrl(url: string, name: string): Saved {
  const at = `${toAbsoluteUrl(url)}${url.includes('?') ? '&' : '?'}download=1`
  const app = isTelegram() ? telegramApp() : null
  if (typeof app?.downloadFile === 'function')
    try {
      app.downloadFile({ url: at, file_name: name })
      return 'saved'
    } catch {
      // An older Telegram has the word and not the deed: its browser takes the file.
    }
  if (app?.openLink) app.openLink(at)
  else pressLink(at, name)
  return 'saved'
}

/**
 * A FILE MADE IN THE BROWSER, INTO THE PERSON'S HANDS. A phone gets the share
 * sheet, where "save video" is. Telegram's own window ignores a download link,
 * so there the file goes through our storage and Telegram saves it by address.
 */
export async function saveFile(blob: Blob, name: string): Promise<Saved> {
  const file = new File([blob], name, { type: blob.type })
  const phone = window.matchMedia('(pointer: coarse)').matches
  if (phone && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'shared'
    } catch (e) {
      // Closing the sheet is an answer; anything else tries the next way.
      if (e instanceof Error && e.name === 'AbortError') return 'refused'
    }
  }
  if (isTelegram() && typeof telegramApp()?.downloadFile === 'function') {
    const url = await uploadToS3(file, name).catch(() => null)
    if (!url) throw new Error('upload')
    return saveUrl(url, name)
  }
  const u = URL.createObjectURL(blob)
  pressLink(u, name)
  window.setTimeout(() => URL.revokeObjectURL(u), 60_000)
  return 'saved'
}
