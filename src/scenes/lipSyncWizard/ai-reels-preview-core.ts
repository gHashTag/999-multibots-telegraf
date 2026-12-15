/**
 * Watermarked-preview-before-payment core (#4189).
 *
 * Contract: the person SEES what they are buying before
 * `updateUserBalance(MONEY_OUTCOME)` runs. The preview reuses the avatar
 * photo they already uploaded (zero provider cost, zero added latency),
 * carries the caption texts the video will speak, and a WATERMARK line so
 * the still cannot be mistaken for the finished render. It is informational,
 * never a gate: nothing here blocks or delays the charge.
 */

/** Marks for the structural ratchet test (no regex with cyrillic allowed). */
export const PREVIEW_PROCEED_MARK = 'ai_reels_preview_shown'

export interface PreviewInput {
  isRu: boolean
  introText1?: string
  introText2?: string
}

// t27-plumbing: presentation-only caption clipping, not a money/screen rule
const MAX_QUOTED_LEN = 60

function quoted(text: string | undefined): string {
  if (!text) return ''
  const trimmed = text.trim()
  return trimmed.length > MAX_QUOTED_LEN
    ? `${trimmed.slice(0, MAX_QUOTED_LEN)}…`
    : trimmed
}

/** Caption under the avatar still: what the video will look and sound like. */
export function buildPreviewCaption(input: PreviewInput): string {
  const q1 = quoted(input.introText1)
  const q2 = quoted(input.introText2)
  const lines: string[] = input.isRu
    ? [
        '👁 <b>Превью — то, что вы покупаете</b>',
        '',
        'Это ваше фото. Видео оживит его и произнесёт:',
      ]
    : [
        '👁 <b>Preview — what you are buying</b>',
        '',
        'This is your photo. The video will bring it to life saying:',
      ]
  if (q1) lines.push(`«${q1}»`)
  if (q2) lines.push(`«${q2}»`)
  lines.push('')
  lines.push(
    input.isRu
      ? '💧 Превью без движения и звука — финальное видео: говорящее фото + ваш голос.'
      : '💧 The preview is still and silent — the final video is this photo speaking with your voice.'
  )
  return lines.join('\n')
}
