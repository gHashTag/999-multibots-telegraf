import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useSetAtom } from 'jotai'
import { useLanguage } from '@/hooks/useLanguage'
import { openLoginAtom } from '@/atoms'
import '@/components/Auth/styles.css'
import {
  answerIdentityRequests,
  boardHash,
  frameHashFor,
  gamePathFor,
  queenPage,
  queenPublicPage,
} from '@/lib/hive'
import { IS_EMBED } from '@/lib/embed'
import { API_BASE } from '@/config'
import { getAppAccessToken } from '@/lib/appSession'
import { getInitData } from '@/lib/telegram'
import { sessionTrustedIn, type FramedWindow } from '@/lib/framedSession'
import {
  cardFromAnchor,
  cardFromSearch,
  keepCard,
  searchWithCard,
  withoutCard,
  type OpenCard,
} from '@/lib/cardChat'
import { CardChat } from '@/components/Queen/CardChat'
import HudMap from '../app-shell/HudMap'
import './Hive.css'

/**
 * THE HIVE -- THE GAME, AS A TAB. THE WHOLE PAGE, NOT PIECES OF IT.
 *
 * Owner, 2026-09-07: "the game is https://t27.ai/#/queen", "add the game as
 * another tab with all its sub-tabs". Owner, 2026-09-10: show the whole page,
 * not parts of it; only adapt it for phones.
 *
 * Two assemblies share this route while the native board is being proven:
 *
 *   default (shell != native)  -- the existing <iframe> over
 *                                 app.t27.ai/queen/ (t27.ai/#/queen). Full
 *                                 board: 22 views, live data, kanban, cards.
 *                                 This is the shipping behaviour.
 *   shell=native               -- the native assembly inside this shell: the
 *                                 moved HUD module (src/app-shell/hud.ts,
 *                                 verbatim copy of the old HUD contract) renders
 *                                 the mission map via <HudMap />. No frame, no
 *                                 cross-origin load. Currently geometry only --
 *                                 live card data follows when the board's public
 *                                 endpoints are wired into the shell.
 *
 * The switch exists so the native version cannot ship until parity of all 22
 * views and live data is proven (screenshots at 375/768/1280 plus the
 * queen-browser-contract and tri-screens-contract tests).
 */

export const BOARD_GRACE_MS = 8000
const WATCH_MS = 400

/** Native shell only behind an explicit flag: ?shell=native in dev, or the
 *  VITE_NATIVE_SHELL=1 build flag. Never on by default in a release build. */
function nativeShell(search: string, dev: boolean): boolean {
  if (dev && new URLSearchParams(search).get('shell') === 'native') return true
  return import.meta.env.VITE_NATIVE_SHELL === '1'
}

export default function HivePage() {
  const { lang, t } = useLanguage()
  const [card, setCard] = useState<OpenCard | null>(() =>
    cardFromSearch(location.search)
  )
  const location = useLocation()
  const navigate = useNavigate()
  const here = useRef('')
  useEffect(() => {
    here.current = `${location.pathname}${location.search}${location.hash}`
  }, [location.pathname, location.search, location.hash])
  const outside = queenPublicPage(lang)
  const dev = import.meta.env.DEV
  const native = nativeShell(location.search, dev)

  // openLogin is needed by the iframe branch but the hook must run
  // unconditionally, before any early return.
  const openLogin = useSetAtom(openLoginAtom)

  useEffect(() => {
    const before = document.title
    document.title = t('app.title')
    return () => {
      document.title = before
    }
  }, [t])

  const openCard = useCallback(
    (next: OpenCard | null) => {
      setCard(next)
      const path = here.current.split('?')[0].split('#')[0]
      const search = here.current.includes('?')
        ? `?${here.current.split('?')[1].split('#')[0]}`
        : ''
      const to = `${path}${searchWithCard(search, next)}`
      if (to !== here.current) navigate(to, { replace: true })
    },
    [navigate]
  )

  const [seenSearch, setSeenSearch] = useState(location.search)

  const page = queenPage(lang, boardHash(location.hash))
  const [loaded, setLoaded] = useState(false)
  const [stuck, setStuck] = useState(false)
  const loadedAt = useRef<number | null>(null)
  const frameRef = useRef<HTMLIFrameElement>(null)
  const loads = useRef(0)

  useLayoutEffect(() => {
    loads.current = 0
  }, [page])

  // The framed game asks who the visitor is. The answer is a 300 s game token
  // minted from this app's credential, never the credential itself.
  useEffect(() => {
    if (IS_EMBED || !sessionTrustedIn(window as unknown as FramedWindow)) {
      return
    }
    return answerIdentityRequests({
      win: window,
      frame: () =>
        loads.current <= 1 ? frameRef.current?.contentWindow : null,
      credential: () => ({
        initData: getInitData(),
        accessToken: getAppAccessToken(), // secret-guard-ok: runtime session accessor, not a literal secret
      }),
      apiBase: API_BASE,
      onSignIn: () => openLogin('board'),
      ownOrigin: window.location.origin,
    })
  }, [openLogin])

  // The frame -> the address, and "did the board draw anything".
  useEffect(() => {
    if (IS_EMBED) return
    let seen: string | null = null
    const id = window.setInterval(() => {
      const frame = frameRef.current
      if (!frame || loadedAt.current === null) return
      let hash = ''
      let drawn = false
      try {
        hash = frame.contentWindow?.location.hash ?? ''
        const board = frame.contentDocument?.getElementById('root')
        drawn = (board?.childElementCount ?? 0) > 0
      } catch {
        // Not this origin's document: nothing to follow, nothing drawn.
      }
      setStuck(!drawn && Date.now() - loadedAt.current > BOARD_GRACE_MS)
      if (hash === seen) return
      seen = hash
      const path = gamePathFor(hash)
      const to = path && keepCard(path, here.current)
      if (to && to !== here.current) navigate(to, { replace: true })
    }, WATCH_MS)
    return () => window.clearInterval(id)
  }, [navigate])

  // The address -> the frame: Back, a link to /game/specs, the tab bar.
  useEffect(() => {
    const win = frameRef.current?.contentWindow
    if (IS_EMBED || !win || loadedAt.current === null) return
    const want = frameHashFor(location.pathname, withoutCard(location.search))
    try {
      if (gamePathFor(win.location.hash) === gamePathFor(want)) return
      win.location.replace(`${win.location.href.split('#')[0]}${want}`)
    } catch {
      // Not this origin's document: it has no view to move.
    }
  }, [location.pathname, location.search])

  // The address -> the card sheet: a shared link, Back, a bookmark. Applied in
  // an effect, not during render, so hooks stay in order.
  useEffect(() => {
    if (seenSearch !== location.search) {
      setSeenSearch(location.search)
      const fromAddress = cardFromSearch(location.search)
      setCard(open =>
        fromAddress?.number === open?.number &&
        (fromAddress?.repo || open?.repo) === open?.repo
          ? open
          : fromAddress
      )
    }
  }, [location.search, seenSearch])

  if (IS_EMBED) {
    return (
      <div className="hive-page">
        <div className="hive-stage">
          <p className="hive-loading hive-inside-game">
            {t('hive.insideGame')}
          </p>
        </div>
      </div>
    )
  }

  /* ---------------------------------------------------------------- native */
  if (native) {
    return (
      <div className="hive-page">
        <div className="hive-stage">
          <a
            className="hive-out"
            href={outside}
            target="_blank"
            rel="noreferrer noopener"
          >
            {t('hive.openOutside')}
          </a>
          <HudMap />
          {card && (
            <CardChat
              key={card.number}
              card={card}
              onClose={() => openCard(null)}
              onResolved={setCard}
            />
          )}
        </div>
      </div>
    )
  }

  /* ---------------------------------------------------------------- iframe */
  return (
    <div className="hive-page">
      <div className="hive-stage">
        {(!loaded || stuck) && (
          <p className="hive-loading">
            <span>{t(stuck ? 'hive.stuck' : 'hive.loading')}</span>
            <a
              className="hive-out"
              href={outside}
              target="_blank"
              rel="noreferrer noopener"
            >
              {t('hive.openOutside')}
            </a>
          </p>
        )}
        <iframe
          ref={frameRef}
          className={`hive-frame${loaded ? ' hive-frame--ready' : ''}`}
          src={page}
          title={t('hive.frameTitle')}
          allow="fullscreen; clipboard-write"
          referrerPolicy="strict-origin-when-cross-origin"
          onLoad={() => {
            loads.current += 1
            loadedAt.current = Date.now()
            setLoaded(true)
            catchCardTaps()
          }}
        />
        {card && (
          <CardChat
            key={card.number}
            card={card}
            onClose={() => openCard(null)}
            onResolved={setCard}
          />
        )}
      </div>
    </div>
  )

  function catchCardTaps() {
    let doc: Document | null | undefined
    try {
      doc = frameRef.current?.contentDocument
    } catch {
      return
    }
    if (typeof doc?.addEventListener !== 'function') return
    doc.addEventListener(
      'click',
      (e: MouseEvent) => {
        if (e.defaultPrevented || e.button !== 0) return
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
        const a = (e.target as Element | null)?.closest?.('a[href]')
        const asked = cardFromAnchor(a)
        if (!asked) return
        e.preventDefault()
        e.stopPropagation()
        openCard(asked)
      },
      true
    )
  }
}
