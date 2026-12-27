import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, X } from 'lucide-react'
import { useLanguage } from '@/hooks/useLanguage'
import { IS_EMBED } from '@/lib/embed'
import { loadRoadNext, type RoadNext } from '@/lib/road'
import './RoadNudge.css'

/**
 * "YOU STOPPED AT STEP 4 OF 8": one line over the tab bar, on every screen but
 * the road itself, until the road is walked. Hidden for a day once it is
 * pressed away or used (owner, 2026-12-26: push people further, proactively).
 */
const KEY = 'road:nudge-quiet-until'
const DAY = 86_400_000
// The chat's own foot is the message field: nothing may stand over it.
const QUIET = [
  /^\/browser(\/|$)/, // the window has its own line there
  /^\/chat/,
  /^\/welcome/,
  /^\/profile/,
  /^\/passport/,
  /^\/game/,
  /^\/pair/,
]

const quiet = () => {
  try {
    return Number(localStorage.getItem(KEY) ?? 0) > Date.now()
  } catch {
    return false
  }
}

export function RoadNudge() {
  const { t } = useLanguage()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [next, setNext] = useState<RoadNext | null>(null)
  const off = IS_EMBED || QUIET.some(re => re.test(pathname))

  useEffect(() => {
    if (off || next || quiet()) return
    let live = true
    void loadRoadNext().then(n => {
      if (live && n) setNext(n)
    })
    return () => {
      live = false
    }
  }, [off, next])

  if (off || !next?.step || quiet()) return null

  const rest = () => {
    try {
      localStorage.setItem(KEY, String(Date.now() + DAY))
    } catch {
      // Private mode: it comes back with the next launch.
    }
    setNext({ ...next, step: null })
  }

  return (
    <aside className="road-nudge" data-testid="road-nudge">
      <button
        type="button"
        className="road-nudge__go"
        onClick={() => {
          const step = next.step
          rest()
          navigate(`/profile?road=${step}`)
        }}
      >
        <span>{t('road.open', { n: next.index ?? 1, total: next.total })}</span>
        <b>
          {t('road.go')}
          <ArrowRight size={16} aria-hidden="true" />
        </b>
      </button>
      <button
        type="button"
        className="road-nudge__off"
        aria-label={t('road.hide')}
        onClick={rest}
      >
        <X size={18} aria-hidden="true" />
      </button>
      <i
        aria-hidden="true"
        style={{ width: `${(100 * ((next.index ?? 1) - 1)) / next.total}%` }}
      />
    </aside>
  )
}
