/** My voice over my film, as the app sees it (render src/voiceover/voiceover.ts, voice-over.t27). */
import { API_BASE } from '@/config'
import { apiFetch } from '@/lib/apiFetch'
import { uploadToS3 } from '@/lib/s3Upload'
import type {
  Said,
  VoiceState,
} from '../../../packages/vibee-atoms/src/voice-over'

export interface VoiceView {
  sample: boolean
  consent: string | null
  work: {
    id: number
    state: VoiceState
    video: string
    url: string | null
    error: string | null
  } | null
}
const AT = `${API_BASE}/api/voiceover`
export const seeVoice = () => apiFetch<VoiceView>(AT)
export const voiceConsent = (on: boolean) =>
  apiFetch<VoiceView>(`${AT}/consent`, {
    method: 'POST',
    body: JSON.stringify({ on }),
  })

/** The film goes to the shelf, then the server speaks; the answer is the id of the film. */
export async function askVoice(
  film: Blob,
  name: string,
  slides: readonly Said[],
  lang: string
): Promise<string> {
  const url = await uploadToS3(
    new File([film], name, { type: 'video/mp4' }),
    name
  ).catch(() => null)
  const file = /\/api\/files\/([a-f0-9]{24})\//.exec(url ?? '')?.[1]
  if (!file) throw Object.assign(new Error('upload'), { code: 'upload' })
  await apiFetch(`${AT}/film`, {
    method: 'POST',
    body: JSON.stringify({
      file,
      slides: slides.map(({ h, t }) => ({ h, t })),
      lang,
    }),
  })
  return file
}

/** Which film belongs to which card, so that a card opened again finds its voice. */
const KEPT = 't27-voiced'
const kept = (): Record<string, string> => {
  try {
    return JSON.parse(localStorage.getItem(KEPT) ?? '{}') ?? {}
  } catch {
    return {}
  }
}
export const filmOf = (card: string): string | null => kept()[card] ?? null
export const keepFilm = (card: string, film: string) => {
  try {
    localStorage.setItem(KEPT, JSON.stringify({ ...kept(), [card]: film }))
  } catch {
    /* The voice is still made; only this card forgets it. */
  }
}
