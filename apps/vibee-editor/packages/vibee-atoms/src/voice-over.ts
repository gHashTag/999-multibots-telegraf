/** The thin host of voice-over.t27: what is said on a slide and how long the slide is on show. */
import * as SPEC from './spec/voice-over.gen'

export type VoiceState = (typeof SPEC.STATES)[number]
export interface Said {
  h: string
  t: string
}
const S = 100
const frames = (cs: number) => Math.ceil((cs / S) * SPEC.FPS - 1e-9)

/** Seconds of the film that belong to each slide, with the flight into the next one. */
export function segmentsOf(slides: readonly Said[]): number[] {
  return slides.map((x, i) => {
    const words = `${x.h} ${x.t}`.split(/\s+/).length
    const stay = i
      ? Math.min(
          SPEC.STAY_MAX_CS,
          Math.max(SPEC.STAY_MIN_CS, words * SPEC.WORD_CS + SPEC.STAY_ADD_CS)
        )
      : SPEC.OPEN_CS
    const last = i === slides.length - 1
    const more = last ? frames(SPEC.CLOSE_CS) : frames(SPEC.MOVE_CS) - 1
    return (frames(stay) + more) / SPEC.FPS
  })
}

/** Seconds at the end of each slide when the dust is on its way: this part of a film is never stretched. */
export const endsOf = (slides: readonly Said[]): number[] =>
  slides.map(
    (_, i) =>
      (i === slides.length - 1
        ? frames(SPEC.CLOSE_CS)
        : frames(SPEC.MOVE_CS) - 1) / SPEC.FPS
  )

const stop = (s: string) => (/[.!?…:]$/.test(s) ? s : `${s}.`)
export const lineOf = (x: Said): string =>
  [x.h, x.t]
    .map(s => s.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .map(stop)
    .join(' ')
    .slice(0, SPEC.LINE_MAX)

export {
  AT_ONCE,
  CONSENT_KIND,
  CONSENT_SCOPE,
  CONSENT_VERSION,
  DAY_MAX,
  FILM_WAIT_S,
  LINES_MAX,
  LINE_MAX,
} from './spec/voice-over.gen'
