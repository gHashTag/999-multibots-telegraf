import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAtomValue } from 'jotai'
import { KeyRound } from 'lucide-react'
import { myProfileAtom } from '@/atoms'
import { useLanguage } from '@/hooks/useLanguage'
import { revealInStrip } from '@/components/Profile/revealInStrip'
import { haptic } from '@/lib/telegram'
import { PRIMARY_NAV_ITEMS, type PrimaryTabId } from '@/lib/primaryNavigation'
import { TAB_GLYPHS } from '@/lib/tabGlyphs'
import { IS_EMBED } from '@/lib/embed'
import { chatTabHref, readChatTabMemory } from '@/lib/chatTabMemory'
import './TelegramTabBar.css'

// ===============================
// The single navigation surface for the app.
//
// Объединяет две прежние панели, VerticalTabs и BottomNavigation: ни одна
// из них не рендерилась нигде, обе удалены. Совпадающие маршруты слиты, и
// из 6 + 5 вкладок получилось 9 различимых — а затем 5, см. ниже.
// ===============================

interface TabItem {
  id: PrimaryTabId
  route: string
  labelKey: string
  icon: React.ReactNode
  /** Extra path prefixes that should light this tab up. */
  match: RegExp
}

/**
 * Four product tabs instead of one tab per technical step.
 *
 * The previous bar flattened feed, search, learning, editor and four media
 * generators into one row. At nine tabs it was wider than a phone and hid
 * destinations off-screen. The whole creation pipeline now belongs to the AI
 * tab, in the same order as native iOS, with the editor as its final stage.
 * Agent remains the second product tab as requested by the owner.
 */
const TABS: TabItem[] = PRIMARY_NAV_ITEMS.map(item => ({
  ...item,
  icon: TAB_GLYPHS[item.icon],
}))

/**
 * ONE HEADER STYLE ON EVERY TAB (owner, 2026-12-13).
 *
 * /welcome used to be on this list, and it was the only product screen that
 * still showed the legacy top nav (.header-tabs, six emoji links) while every
 * other tab wore the header + this bar. That is not a "full screen" page: the
 * bar overlapped nothing (body[data-tabbar] #root reserves the height in
 * telegram.css, so the agent cards keep their place), and the price of the
 * exception was two different chrome styles in one app. Inside Telegram the
 * top row is hidden by html[data-tg='1'] anyway, so /welcome there had no
 * navigation at all — the fix makes the bottom bar the single nav surface
 * everywhere, which is what the merge of VerticalTabs + BottomNavigation
 * into this bar always claimed to be.
 *
 * What stays hidden are the pages that genuinely own the whole screen: '/'
 * (transient — redirects to /feed), '/home' (marketing landing with its own
 * chrome) and the legal documents.
 */
const HIDDEN_EXACT = new Set([
  '/', // transient — redirects to /feed
  '/home', // marketing landing
  '/privacy-policy',
  '/terms-service',
  '/terms-of-service',
])
const HIDDEN_PREFIXES = ['/instagram/']

export function TelegramTabBar() {
  /**
   * Реальная высота нижней панели в CSS-переменную: константа --nav-height
   * (64px) расходится с фактическими 57px, и на этой разнице превью теряло
   * высоту, а нижние пиксели таймлайна уезжали под панель.
   */
  const scrollRef = useRef<HTMLDivElement>(null)

  /**
   * Активная вкладка подтягивается в видимую часть.
   *
   * Вкладок девять, влезает шесть — три уезжают вправо. Полоса прокручивалась
   * и раньше, но об этом ничто не сообщало: человек видел шесть вкладок и
   * считал, что других нет. Если он оказался на «Профиле» (например по
   * прямой ссылке), активная вкладка была за краем — интерфейс выглядел так,
   * будто ничего не выбрано.
   */

  /** Подсказка «есть ещё»: тень у того края, за которым спрятаны вкладки. */
  const [edges, setEdges] = useState({ start: false, end: false })
  useEffect(() => {
    const sc = scrollRef.current
    if (!sc) return
    const update = () => {
      const max = sc.scrollWidth - sc.clientWidth
      setEdges({ start: sc.scrollLeft > 4, end: sc.scrollLeft < max - 4 })
    }
    update()
    sc.addEventListener('scroll', update, { passive: true })
    const ro =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null
    ro?.observe(sc)
    return () => {
      sc.removeEventListener('scroll', update)
      ro?.disconnect()
    }
  }, [])

  const tabbarRef = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = tabbarRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const publish = () => {
      document.documentElement.style.setProperty(
        '--tabbar-actual-h',
        `${Math.round(el.getBoundingClientRect().height)}px`
      )
    }
    publish()
    const ro = new ResizeObserver(publish)
    ro.observe(el)
    return () => {
      ro.disconnect()
      document.documentElement.style.removeProperty('--tabbar-actual-h')
    }
  }, [])

  const { t } = useLanguage()
  const location = useLocation()
  const myProfile = useAtomValue(myProfileAtom)

  // Активная вкладка подтягивается в видимую часть: вкладок девять, влезает
  // шесть, и по прямой ссылке на «Профиль» активная оказывалась за краем —
  // интерфейс выглядел так, будто ничего не выбрано.
  useEffect(() => {
    const sc = scrollRef.current
    if (!sc) return
    /*
     * `[aria-current]` is the whole selector now. The first half looked for
     * `.tma-tabbar__item.is-active`, and the markup below writes `active`
     * (no `is-` prefix) -- half of this query had never matched anything
     * (found in the navigation census, 2026-09-23). A selector that cannot
     * match reads like a second safeguard and is none.
     */
    const active = sc.querySelector<HTMLElement>('[aria-current="page"]')
    if (!active) return
    /*
     * Only the strip moves. `scrollIntoView` also scrolls every scrolling
     * ancestor, which on the profile pulled the whole page down to the strip
     * (measured at 390px); revealInStrip is the same fix, shared.
     */
    revealInStrip(sc, active)
  }, [location.pathname])

  // Inside the game's TRI frame the game draws the navigation.
  const hidden =
    IS_EMBED ||
    HIDDEN_EXACT.has(location.pathname) ||
    HIDDEN_PREFIXES.some(p => location.pathname.startsWith(p))

  // Published on <body> so page layout can reserve space for the bar without
  // every page needing to know it exists.
  useEffect(() => {
    if (hidden) {
      document.body.removeAttribute('data-tabbar')
    } else {
      document.body.setAttribute('data-tabbar', 'visible')
    }
    return () => document.body.removeAttribute('data-tabbar')
  }, [hidden])

  if (hidden) return null

  const activeId =
    TABS.find(tab => tab.match.test(location.pathname))?.id ??
    // /:username is the profile route for a logged-in user
    (myProfile?.username && location.pathname === `/${myProfile.username}`
      ? 'profile'
      : undefined)

  return (
    <nav
      ref={tabbarRef}
      className={`tma-tabbar${location.pathname.startsWith('/game') ? ' tma-tabbar--game' : ''}`}
      aria-label="Primary"
    >
      <div
        ref={scrollRef}
        className={`tma-tabbar__scroll${edges.start ? ' has-start' : ''}${edges.end ? ' has-end' : ''}`}
      >
        {TABS.map(tab => {
          // ProfileRedirect resolves /profile to /:username, but linking
          // straight there avoids a redirect hop when the profile is loaded.
          // The agents tab returns to the chat left last; the market only
          // until it has been seen once (lib/chatTabMemory.ts).
          const to =
            tab.id === 'profile' && myProfile?.username
              ? `/${myProfile.username}`
              : tab.id === 'chat'
                ? chatTabHref(location, readChatTabMemory())
                : tab.route

          return (
            <Link
              key={tab.id}
              to={to}
              className={`tma-tabbar__item ${activeId === tab.id ? 'active' : ''}`}
              onClick={() => haptic.selection()}
              aria-current={activeId === tab.id ? 'page' : undefined}
            >
              <span className="tma-tabbar__icon">{tab.icon}</span>
              <span className="tma-tabbar__label">{t(tab.labelKey)}</span>
            </Link>
          )
        })}
      </div>
      {/*
        Keys & XP comes LAST (owner, 2026-10-02): it is the game's account
        page, not a destination, and leading the bar it pushed the shared
        tabs right and took the thumb's first reach.
      */}
      {location.pathname.startsWith('/game') && (
        <Link
          to="/game/account"
          className="tma-tabbar__account"
          aria-current={
            location.pathname === '/game/account' ? 'page' : undefined
          }
        >
          <KeyRound size={20} aria-hidden="true" />
          <span>{t('hiveAccount.short')}</span>
        </Link>
      )}
    </nav>
  )
}
