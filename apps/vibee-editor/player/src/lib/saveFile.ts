import { getWebApp, isTelegram } from './telegram'
import { uploadToS3 } from './s3Upload'
import { toAbsoluteUrl } from './mediaUrl'

/** The device hands a file over only right after a press; a film ends long after it. */
export const needsPress = (): boolean =>
  isTelegram() || window.matchMedia('(pointer: coarse)').matches

export type Saved = 'shared' | 'saved' | 'refused'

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
  const app = getWebApp() as unknown as {
    downloadFile?: (p: { url: string; file_name: string }) => void
    openLink?: (url: string) => void
  } | null
  if (isTelegram() && typeof app?.downloadFile === 'function') {
    const url = await uploadToS3(file, name).catch(() => null)
    if (!url) throw new Error('upload')
    const at = `${toAbsoluteUrl(url)}${url.includes('?') ? '&' : '?'}download=1`
    try {
      app.downloadFile({ url: at, file_name: name })
    } catch {
      // An older Telegram has the word and not the deed: its browser takes the file.
      app.openLink?.(at)
    }
    return 'saved'
  }
  const a = document.createElement('a')
  const u = URL.createObjectURL(blob)
  a.href = u
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(u), 60_000)
  return 'saved'
}
