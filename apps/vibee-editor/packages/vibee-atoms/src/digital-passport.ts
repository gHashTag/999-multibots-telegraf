import {
  MRZ_CHARS,
  NUMBER_ALPHABET,
  NUMBER_GROUP_CHARS,
  NUMBER_GROUPS,
  NUMBER_PREFIX,
  SOUL_PREVIEW_LINES,
  STATUS_BY,
  STATUSES,
  STEP_NEEDS_CONSENT,
  STEP_STATE_BY,
  STEP_STATES,
  STEPS,
} from './spec/digital-passport.gen'

/**
 * THE DIGITAL PASSPORT, READ FROM ITS SPEC (spec/digital-passport.t27).
 *
 * The spec holds the decisions as tables; this module turns facts into an
 * index and reads the answer. The render service (src/passport) and the mini
 * app import the same functions, so a status on the card and a status on the
 * public page cannot disagree.
 */
export type PassportStep = (typeof STEPS)[number]
export type PassportStepState = (typeof STEP_STATES)[number]
export type PassportStatus = (typeof STATUSES)[number]

const bit = (on: boolean, weight: number) => (on ? weight : 0)

export function passportStepState(
  step: PassportStep,
  facts: { hasData: boolean; consent: boolean }
): PassportStepState {
  const consentOk = !STEP_NEEDS_CONSENT[STEPS.indexOf(step)] || facts.consent
  return STEP_STATES[STEP_STATE_BY[bit(facts.hasData, 1) + bit(consentOk, 2)]]
}

export function passportStatus(facts: {
  soul: boolean
  voice: boolean
  face: boolean
  paused: boolean
}): PassportStatus {
  const row =
    bit(facts.soul, 1) +
    bit(facts.voice, 2) +
    bit(facts.face, 4) +
    bit(facts.paused, 8)
  return STATUSES[STATUS_BY[row]]
}

/** `T27-XXXX-XXXX` from the first bytes of a digest. The caller keys it. */
export function passportNumberFrom(digest: Uint8Array): string {
  const chars = NUMBER_GROUPS * NUMBER_GROUP_CHARS
  if (digest.length < chars) throw new RangeError('digest is too short')
  const groups: string[] = [NUMBER_PREFIX]
  for (let g = 0; g < NUMBER_GROUPS; g += 1) {
    let group = ''
    for (let c = 0; c < NUMBER_GROUP_CHARS; c += 1)
      group +=
        NUMBER_ALPHABET[
          digest[g * NUMBER_GROUP_CHARS + c] % NUMBER_ALPHABET.length
        ]
    groups.push(group)
  }
  return groups.join('-')
}

/** Up to two initials for the monogram; empty when there is no name. */
export function passportInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(word => [...word][0] ?? '')
    .join('')
    .toUpperCase()
}

/** The first lines of a SOUL.md, and whether anything was left out. */
export function soulPreview(soul: string): { text: string; more: boolean } {
  const lines = soul.trim().split('\n')
  return {
    text: lines.slice(0, SOUL_PREVIEW_LINES).join('\n'),
    more: lines.length > SOUL_PREVIEW_LINES,
  }
}

/* A document's machine zone is Latin only: ICAO-like transliteration. */
const LATIN: Record<string, string> = Object.fromEntries(
  (
    'а:A б:B в:V г:G д:D е:E ё:E ж:ZH з:Z и:I й:I к:K л:L м:M н:N о:O п:P р:R с:S т:T ' + // cyrillic-ok: transliteration table
    'у:U ф:F х:KH ц:TS ч:CH ш:SH щ:SHCH ъ: ы:Y ь: э:E ю:IU я:IA і:I ї:I є:IE ґ:G'
  ) // cyrillic-ok: transliteration table
    .split(' ')
    .map(pair => pair.split(':') as [string, string])
)

const machine = (text: string) =>
  [...text.toLowerCase().normalize('NFC')]
    .map(ch => LATIN[ch] ?? ch.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))
    .join('')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '<')
    .replace(/^<+|<+$/g, '')

const fill = (text: string) => text.padEnd(MRZ_CHARS, '<').slice(0, MRZ_CHARS)

/** Two decorative machine-readable lines. They carry nothing the card hides. */
export function passportMachineLines(card: {
  number: string
  name: string
  issuedAt: string
}): [string, string] {
  return [
    fill(`P<T27<<${machine(card.name)}`),
    fill(
      `${card.number.replace(/-/g, '')}<<${card.issuedAt.slice(0, 10).replace(/-/g, '')}`
    ),
  ]
}
