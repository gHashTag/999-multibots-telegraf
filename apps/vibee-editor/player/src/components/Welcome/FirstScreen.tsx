import { useState, type ReactNode } from 'react'
import type { Door } from '../../../../packages/vibee-atoms/src/welcome-doors'
import type { Language } from '@/hooks/useLanguage'
import { allAgentsPrice } from '@/components/Agents/onePrice'
import { CosmicStage } from './CosmicStage'
import { DoorStage } from './DoorStage'

const PER_MONTH = {
  en: 'Telegram Stars a month for all agents',
  ru: 'звёзд Telegram в месяц за всех агентов', // cyrillic-ok
}

/** The particles need WebAssembly and a person who did not ask for less motion. */
const canFly = () =>
  typeof WebAssembly !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * THE FIRST SCREEN OF EVERY ENTRANCE, IN STAR PARTICLES (owner, 2026-12-26:
 * "study how the lessons morph and apply it to the welcome screen"). /welcome,
 * a client bot's /welcome/<door> and the sign-in all draw this. The scroll moves
 * the same grains from slide to slide. Where the factory cannot run, or less
 * motion was asked for, the still screen of the door stands instead.
 */
export function FirstScreen({
  door,
  lang,
  children,
}: {
  door: Door
  lang: Language
  /** The action the place needs: start, or sign in. */
  children: ReactNode
}) {
  const [cosmic, setCosmic] = useState(canFly)
  const l = lang === 'ru' ? 'ru' : 'en'
  if (!cosmic)
    return (
      <DoorStage door={door} lang={lang}>
        {children}
      </DoorStage>
    )
  return (
    <CosmicStage
      door={door}
      lang={lang}
      price={allAgentsPrice(l)}
      priceNote={PER_MONTH[l]}
      onFail={() => setCosmic(false)}
    >
      {children}
    </CosmicStage>
  )
}
