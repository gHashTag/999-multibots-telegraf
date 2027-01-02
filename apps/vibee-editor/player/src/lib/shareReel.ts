/**
 * THE SHARE PRESS (plan-reel.t27 v4): a finished reel leaves by the device's
 * own share -- the file when the device can carry one, the link when it can
 * share but not files, the link copied to the clipboard when the device has
 * no share at all. A share sends what is already out and never re-uploads:
 * the file is fetched from the reel's own address, which is the same address
 * the watch press opens.
 */
import { SHARE_COPY, SHARE_FILE, SHARE_LINK } from '@/spec/plan-reel.gen'
import { shareOf } from './planReel'

export type ShareOutcome = 'shared' | 'copied' | 'failed'

/** The reel's file, fetched from the address it already stands on. */
async function reelFile(url: string): Promise<File | null> {
  const r = await fetch(url)
  if (!r.ok) return null
  const blob = await r.blob()
  return new File([blob], 'reel.mp4', { type: 'video/mp4' })
}

export async function shareReel(
  url: string,
  title: string
): Promise<ShareOutcome> {
  const canShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function'
  const file = canShare ? await reelFile(url).catch(() => null) : null
  const way = shareOf(!!file, canShare)
  try {
    if (way === SHARE_FILE && file) {
      await navigator.share({ title, files: [file] })
      return 'shared'
    }
    if (way === SHARE_LINK) {
      await navigator.share({ title, url })
      return 'shared'
    }
    if (way === SHARE_COPY) {
      await navigator.clipboard.writeText(url)
      return 'copied'
    }
    return 'failed'
  } catch {
    // The person stepped out of the share sheet, or the clipboard is not
    // there. Both say the same to her: nothing left this screen.
    return 'failed'
  }
}
