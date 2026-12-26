import { useState, useEffect, useCallback, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAtomValue, useSetAtom } from 'jotai'
import { useLanguage } from '@/hooks/useLanguage'
import {
  projectAtom,
  // User & Quota atoms
  userAtom,
  renderQuotaAtom,
  openLoginAtom,
  fetchQuotaAtom,
  logoutAtom,
  myProfileAtom,
  clearProfileAtom,
  // Instagram connection
  instagramStatusAtom,
  fetchInstagramStatusAtom,
  connectInstagramAtom,
  disconnectInstagramAtom,
  // Dev mode
  isDevModeAtom,
  hasUnlimitedRendersAtom,
} from '@/atoms'
import {
  AudioLines,
  Bot,
  Clapperboard,
  FileText,
  Film,
  Image,
  Newspaper,
  ScanFace,
  Scissors,
  Search,
  Sparkles,
  UserRound,
  X,
  Zap,
  Keyboard,
  Instagram,
  Link2,
  Unlink,
  Loader2,
  type LucideIcon,
} from 'lucide-react'
import { UserAvatar, PaywallModal } from '@/components/Auth'
import { RemixBadge } from '@/components/RemixBadge'
import './styles.css'
import { brandingAtom, loadBrandingAtom } from '@/atoms/branding'
import { getInitData, isTelegram } from '@/lib/telegram'
import {
  canSignOutEverywhere,
  getAppAccessToken,
  logoutAllAppSessions,
} from '@/lib/appSession'
import { AI_PIPELINE_STAGES, type AiPipelineStageId } from '@/lib/aiPipeline'
import { IS_EMBED } from '@/lib/embed'
import { LevelSwitch } from '@/components/Level/LevelSwitch'
import { chatTabHref, readChatTabMemory } from '@/lib/chatTabMemory'

// Page navigation tabs. Editor belongs to the AI creation pipeline.
const NAV_TABS = [
  { id: 'feed', icon: Film, labelKey: 'tabs.feed', route: '/feed' },
  { id: 'blog', icon: Newspaper, labelKey: 'tabs.blog', route: '/blog' },
  { id: 'agents', icon: Bot, labelKey: 'tabs.agents', route: '/agents' },
  { id: 'search', icon: Search, labelKey: 'tabs.search', route: '/search' },
  {
    id: 'ai',
    icon: Sparkles,
    labelKey: 'tabs.ai',
    route: '/generate',
    hasSubmenu: true,
  },
  {
    id: 'profile',
    icon: UserRound,
    labelKey: 'tabs.profile',
    route: '/profile',
    isDynamic: true,
  },
] as const

// The steps of the AI menu, drawn in the same line as the tabs.
const STAGE_ICONS: Record<AiPipelineStageId, LucideIcon> = {
  script: FileText,
  audio: AudioLines,
  image: Image,
  avatar: ScanFace,
  video: Clapperboard,
  editor: Scissors,
}

// Route patterns to match for active state
const ROUTE_PATTERNS: Record<string, RegExp> = {
  feed: /^\/feed/,
  blog: /^\/blog/,
  agents: /^\/(agents|chat|crm\/\d+\/chat(\/|$))/,
  search: /^\/search/,
  ai: /^\/generate/,
  profile:
    /^\/(?!feed|blog|agents|search|editor|generate|templates|chat)[^/]+$/, // matches /:username but not known routes
}

// Export settings stored in localStorage
interface ExportSettings {
  codec: 'h264' | 'h265' | 'vp9' | 'prores'
  quality: 'high' | 'medium' | 'low'
}

const DEFAULT_EXPORT_SETTINGS: ExportSettings = {
  codec: 'h264',
  quality: 'high',
}

function getExportSettings(): ExportSettings {
  try {
    const saved = localStorage.getItem('vibee-export-settings')
    return saved
      ? { ...DEFAULT_EXPORT_SETTINGS, ...JSON.parse(saved) }
      : DEFAULT_EXPORT_SETTINGS
  } catch {
    return DEFAULT_EXPORT_SETTINGS
  }
}

function saveExportSettings(settings: ExportSettings) {
  localStorage.setItem('vibee-export-settings', JSON.stringify(settings))
}

export function Header() {
  // Language hook
  const { lang, setLang, t } = useLanguage()
  const location = useLocation()
  const navigate = useNavigate()

  // Jotai atoms
  const project = useAtomValue(projectAtom)
  const myProfile = useAtomValue(myProfileAtom)

  // User & Quota state
  const user = useAtomValue(userAtom)
  const quota = useAtomValue(renderQuotaAtom)
  const isDevMode = useAtomValue(isDevModeAtom)
  const hasUnlimitedRenders = useAtomValue(hasUnlimitedRendersAtom)

  // User actions
  const fetchQuota = useSetAtom(fetchQuotaAtom)
  const logout = useSetAtom(logoutAtom)
  const clearProfile = useSetAtom(clearProfileAtom)
  const handleLogout = useCallback(() => {
    clearProfile()
    logout()
  }, [clearProfile, logout])
  // Every session of the person on the server; this tab is cleared first,
  // so the single-tab logout after it has nothing left to send.
  const handleLogoutAll = useCallback(() => {
    void logoutAllAppSessions()
    clearProfile()
    logout()
  }, [clearProfile, logout])

  // Browser credentials and identity state have the same lifetime. If a
  // restored UI has no Bearer session and no signed Mini App launch, it is a
  // guest even if older storage once contained an owner profile.
  useEffect(() => {
    if (user && !getAppAccessToken() && !getInitData()) handleLogout()
  }, [user, handleLogout])

  // White label: внутри мини-аппа шапка носит имя и аватар бота владельца,
  // а не наш логотип. Бренд подтверждается подписью на сервере.
  const branding = useAtomValue(brandingAtom)
  const loadBranding = useSetAtom(loadBrandingAtom)
  useEffect(() => {
    void loadBranding()
  }, [loadBranding])

  /**
   * Заголовок вкладки — часть того же бренда, что и шапка.
   *
   * Выше объяснено, почему вспышка «VIBEE перед именем партнёра» в шапке —
   * не косметика. Во вкладке браузера то же имя стояло НАВСЕГДА: в index.html
   * зашито «VIBEE - AI Video Editor», и `document.title` не менял никто
   * (грепом по всему src — ноль совпадений). То есть партнёр, купивший
   * приложение под своим именем, видел чужое в каждой вкладке.
   *
   * Ждём `resolved`, а не `branded`: до ответа сервера неизвестно, чей это
   * бот, и переписывать заголовок раньше времени значит воспроизвести ту же
   * вспышку, только в заголовке.
   */
  useEffect(() => {
    if (!branding.resolved) return
    const next = branding.title || t('app.title')
    if (next && document.title !== next) document.title = next
  }, [branding.resolved, branding.title, t])
  const openLogin = useSetAtom(openLoginAtom)

  // Instagram connection
  const instagramStatus = useAtomValue(instagramStatusAtom)
  const fetchInstagramStatus = useSetAtom(fetchInstagramStatusAtom)
  const connectInstagram = useSetAtom(connectInstagramAtom)
  const disconnectInstagram = useSetAtom(disconnectInstagramAtom)
  const [isConnectingInstagram, setIsConnectingInstagram] = useState(false)
  const [isDisconnectingInstagram, setIsDisconnectingInstagram] =
    useState(false)

  // Fetch quota on mount if user is logged in
  useEffect(() => {
    if (user) {
      fetchQuota()
    }
  }, [user, fetchQuota])

  // Haptic feedback helper
  const triggerHaptic = useCallback((duration = 10) => {
    if ('vibrate' in navigator) {
      navigator.vibrate(duration)
    }
  }, [])

  // Handle tab click with haptic
  const handleTabClick = useCallback(
    (e: React.MouseEvent, tab: (typeof NAV_TABS)[number]) => {
      triggerHaptic()

      // For profile tab, use dynamic route
      if (tab.id === 'profile' && myProfile?.username) {
        e.preventDefault()
        navigate(`/${myProfile.username}`)
      }
    },
    [triggerHaptic, myProfile, navigate]
  )

  // Get profile route dynamically
  const getTabRoute = useCallback(
    (tab: (typeof NAV_TABS)[number]) => {
      if (tab.id === 'profile' && myProfile?.username) {
        return `/${myProfile.username}`
      }
      // The chat left last, the market only once (lib/chatTabMemory.ts).
      if (tab.id === 'agents') return chatTabHref(location, readChatTabMemory())
      return tab.route
    },
    [myProfile, location]
  )

  // Find active tab index for slide indicator
  const activeTabIndex = NAV_TABS.findIndex(tab =>
    ROUTE_PATTERNS[tab.id]?.test(location.pathname)
  )

  const [showSettings, setShowSettings] = useState(false)
  const [brandFaceBroken, setBrandFaceBroken] = useState(false)
  const [exportSettings, setExportSettings] =
    useState<ExportSettings>(getExportSettings)
  const [showAiSubmenu, setShowAiSubmenu] = useState(false)
  const aiSubmenuRef = useRef<HTMLDivElement>(null)

  // Close AI submenu when clicking outside
  useEffect(() => {
    if (!showAiSubmenu) return

    const handleClickOutside = (e: MouseEvent) => {
      if (
        aiSubmenuRef.current &&
        !aiSubmenuRef.current.contains(e.target as Node)
      ) {
        setShowAiSubmenu(false)
      }
    }

    document.addEventListener('click', handleClickOutside)
    return () => document.removeEventListener('click', handleClickOutside)
  }, [showAiSubmenu])

  // Fetch Instagram status when settings modal opens
  useEffect(() => {
    if (showSettings && user) {
      fetchInstagramStatus()
    }
  }, [showSettings, user, fetchInstagramStatus])

  const handleSettingsChange = (key: keyof ExportSettings, value: string) => {
    const newSettings = { ...exportSettings, [key]: value }
    setExportSettings(newSettings)
    saveExportSettings(newSettings)
  }

  // Instagram connect handler
  const handleConnectInstagram = useCallback(async () => {
    setIsConnectingInstagram(true)
    try {
      await connectInstagram()
      // Poll for status updates after OAuth redirect
      const pollStatus = setInterval(async () => {
        await fetchInstagramStatus()
      }, 2000)
      setTimeout(() => clearInterval(pollStatus), 60000)
    } finally {
      setIsConnectingInstagram(false)
    }
  }, [connectInstagram, fetchInstagramStatus])

  // Instagram disconnect handler
  const handleDisconnectInstagram = useCallback(async () => {
    setIsDisconnectingInstagram(true)
    try {
      await disconnectInstagram()
    } finally {
      setIsDisconnectingInstagram(false)
    }
  }, [disconnectInstagram])

  // Note: Undo/Redo, Play, Save, Load, Reset buttons moved to Timeline.tsx

  // Inside the game's TRI frame the game draws the navigation: the logo row,
  // the tabs (pinned to the bottom on phones), the language toggle and the
  // settings go. The paywall stays. LoginModal does NOT live here any more:
  // it is mounted once in App.tsx, because a page without a Header could
  // still open it and then nothing rendered. This return must stay below
  // every hook.
  if (IS_EMBED) {
    return <PaywallModal />
  }

  return (
    <>
      {/* Skip navigation link for keyboard users */}
      <a href="#main-content" className="skip-nav">
        {t('a11y.skipToContent')}
      </a>
      <header className="header" role="banner">
        <div className="header-left">
          <Link to="/" className="logo">
            {/* Порядок веток важен.
                Раньше «бренда нет» и «бренд ещё не приехал» были неотличимы, и
                в обоих случаях сразу рисовался наш логотип. Внутри
                партнёрского бота это давало вспышку: человек видел VIBEE, а
                через мгновение — бренд партнёра. Партнёр покупает приложение
                под своим именем, чужое перед ним недопустимо.
                Поэтому внутри Telegram, пока ответ /branding не получен, место
                держит пустая заглушка тех же размеров — она не мигает и не
                двигает соседние элементы. На открытом вебе брендинга не будет
                никогда, ждать нечего, логотип показывается сразу. */}
            {branding.branded ? (
              <span className="logo-brand">
                {/* The title stands on its own, so a picture that does not
                    load simply goes: a broken-image icon beside a brand name
                    reads as a broken app. */}
                {branding.avatarUrl && !brandFaceBroken ? (
                  <img
                    src={branding.avatarUrl}
                    alt={branding.title || ''}
                    className="logo-brand-avatar"
                    onError={() => setBrandFaceBroken(true)}
                  />
                ) : null}
                <span className="logo-brand-title">{branding.title}</span>
              </span>
            ) : !branding.resolved && isTelegram() ? (
              <span className="logo-placeholder" aria-hidden="true" />
            ) : (
              <span className="logo-t27">
                <img
                  src="/t27-mark.svg"
                  alt=""
                  aria-hidden="true"
                  className="logo-t27-mark"
                />
                <span className="logo-t27-text">Trinity S³AI</span>
              </span>
            )}
          </Link>
        </div>

        {/* The navigation tiles of the UI Kit: a line icon over a mono caption */}
        <nav className="header-tabs" aria-label="Main navigation">
          {/* Slide indicator */}
          {activeTabIndex >= 0 && (
            <div
              className="header-tabs-indicator"
              style={
                { '--active-index': activeTabIndex } as React.CSSProperties
              }
            />
          )}

          {NAV_TABS.map(tab => {
            const isActive = ROUTE_PATTERNS[tab.id]?.test(location.pathname)
            const tabRoute = getTabRoute(tab)
            const hasSubmenu = 'hasSubmenu' in tab && tab.hasSubmenu
            const Icon = tab.icon

            // AI tab with click submenu
            if (hasSubmenu) {
              return (
                <div
                  key={tab.id}
                  className="header-tab-wrapper"
                  ref={aiSubmenuRef}
                >
                  <Link
                    to={tabRoute}
                    className={`header-tab ${isActive ? 'active' : ''}`}
                    title={t(tab.labelKey)}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={e => {
                      e.preventDefault()
                      e.stopPropagation()
                      triggerHaptic()
                      setShowAiSubmenu(!showAiSubmenu)
                    }}
                  >
                    <Icon className="header-tab-icon" aria-hidden="true" />
                    <span className="header-tab-label">{t(tab.labelKey)}</span>
                  </Link>

                  {/* AI Click Submenu */}
                  {showAiSubmenu && (
                    <div
                      className="header-submenu"
                      onClick={e => e.stopPropagation()}
                    >
                      {AI_PIPELINE_STAGES.map(item => {
                        const StageIcon = STAGE_ICONS[item.id]
                        return (
                          <Link
                            key={item.id}
                            to={item.route}
                            className="header-submenu-item"
                            onClick={() => {
                              triggerHaptic()
                              setShowAiSubmenu(false)
                            }}
                          >
                            <StageIcon
                              size={18}
                              strokeWidth={1.5}
                              aria-hidden="true"
                            />
                            <span className="submenu-label">
                              {lang === 'ru' ? item.labelRu : item.labelEn}
                            </span>
                          </Link>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            }

            return (
              <Link
                key={tab.id}
                to={tabRoute}
                className={`header-tab ${isActive ? 'active' : ''}`}
                title={t(tab.labelKey)}
                aria-current={isActive ? 'page' : undefined}
                onClick={e => handleTabClick(e, tab)}
              >
                <Icon className="header-tab-icon" aria-hidden="true" />
                <span className="header-tab-label">{t(tab.labelKey)}</span>
              </Link>
            )
          })}
        </nav>

        <div className="header-center">
          <RemixBadge />
        </div>

        <div className="header-right">
          {/* View the app as another level: admins and dev builds only. */}
          <LevelSwitch variant="select" />

          {/* The door for a person's own agent: address, key, settings. It
              stays on the narrowest screen, where the language button goes. */}
          <Link
            to="/agents/connect"
            className="header-mcp"
            title={lang === 'ru' ? 'Подключить агента' : 'Connect an agent'}
            aria-current={
              location.pathname === '/agents/connect' ? 'page' : undefined
            }
          >
            MCP
          </Link>

          {/* Language Switcher */}
          <button
            className="header-button lang-toggle"
            onClick={() => setLang(lang === 'en' ? 'ru' : 'en')}
            title={
              lang === 'en' ? 'Переключить на русский' : 'Switch to English'
            }
          >
            {lang.toUpperCase()}
          </button>

          {/* User login / Quota display */}
          {user ? (
            <div className="user-section">
              {/* Quota display - show unlimited for dev/admin */}
              {hasUnlimitedRenders ? (
                <div
                  className="quota-display unlimited"
                  title={
                    isDevMode
                      ? 'Development mode - unlimited renders'
                      : 'Admin mode - unlimited renders'
                  }
                >
                  <Zap size={14} />
                  <span>∞ {isDevMode ? 'DEV' : 'ADMIN'}</span>
                </div>
              ) : (
                quota && (
                  <div
                    className={`quota-display ${
                      quota.free_remaining === 0 && !quota.subscription
                        ? 'exhausted'
                        : quota.free_remaining <= 1
                          ? 'warning'
                          : ''
                    }`}
                    title={`${quota.total_renders} renders used`}
                  >
                    <Zap size={14} />
                    <span>
                      {quota.subscription
                        ? quota.subscription.remaining === null
                          ? t('quota.unlimited')
                          : `${quota.subscription.remaining} ${t('quota.left')}`
                        : `${quota.free_remaining}/3 ${t('quota.free')}`}
                    </span>
                  </div>
                )
              )}
              <UserAvatar
                user={user}
                avatarUrl={myProfile?.avatar_url ?? undefined}
                /*
                 * ВЫХОД — ТОЛЬКО ПРИ СЕССИИ БРАУЗЕРА.
                 *
                 * Найдено живым прогоном 07.09.2026: внутри Telegram нажатие
                 * «Выйти» чистило память, а `telegramAutoLoginAtom` возвращал
                 * человека из launch-данных за доли секунды. Итог хуже
                 * бездействия — шапка предлагала «Войти», хранилище уже
                 * содержало пользователя, а профиль отвечал «Пользователь не
                 * найден».
                 *
                 * Выходить осмысленно там, где вход был отдельным действием:
                 * в вебе, где есть Bearer-сессия. Внутри мини-аппа выход — это
                 * закрыть мини-апп, и кнопка, обещающая иное, лжёт.
                 */
                onLogout={getAppAccessToken() ? handleLogout : undefined}
                onLogoutAll={
                  canSignOutEverywhere() ? handleLogoutAll : undefined
                }
              />
            </div>
          ) : (
            <button
              type="button"
              className="telegram-login-btn small"
              onClick={() => openLogin(null)}
            >
              <span>{t('login.button')}</span>
            </button>
          )}
        </div>

        {/* Note: Export button, blob warning dialogs, reset/save dialogs moved to Timeline.tsx */}

        {/* Settings Modal */}
        {showSettings && (
          <div
            className="settings-overlay"
            onClick={() => setShowSettings(false)}
          >
            <div className="settings-modal" onClick={e => e.stopPropagation()}>
              <div className="settings-header">
                <h2>{t('settings.title')}</h2>
                <button
                  className="settings-close"
                  onClick={() => setShowSettings(false)}
                >
                  <X size={20} />
                </button>
              </div>

              <div className="settings-content">
                {/* Export Settings */}
                <div className="settings-section">
                  <h3>{t('settings.export')}</h3>
                  <div className="settings-row">
                    <label>{t('settings.codec')}</label>
                    <select
                      value={exportSettings.codec}
                      onChange={e =>
                        handleSettingsChange('codec', e.target.value)
                      }
                    >
                      <option value="h264">{t('codec.h264')}</option>
                      <option value="h265">{t('codec.h265')}</option>
                      <option value="vp9">{t('codec.vp9')}</option>
                      <option value="prores">{t('codec.prores')}</option>
                    </select>
                  </div>
                  <div className="settings-row">
                    <label>{t('settings.quality')}</label>
                    <select
                      value={exportSettings.quality}
                      onChange={e =>
                        handleSettingsChange('quality', e.target.value)
                      }
                    >
                      <option value="high">{t('quality.high')}</option>
                      <option value="medium">{t('quality.medium')}</option>
                      <option value="low">{t('quality.low')}</option>
                    </select>
                  </div>
                </div>

                {/* Keyboard Shortcuts */}
                <div className="settings-section">
                  <h3>
                    <Keyboard size={16} /> {t('settings.shortcuts')}
                  </h3>
                  <div className="shortcuts-grid">
                    <div className="shortcut-item">
                      <kbd>Space</kbd>
                      <span>{t('shortcut.playPause')}</span>
                    </div>
                    <div className="shortcut-item">
                      <kbd>J / K / L</kbd>
                      <span>{t('shortcut.jkl')}</span>
                    </div>
                    <div className="shortcut-item">
                      <kbd>Cmd/Ctrl + Z</kbd>
                      <span>{t('shortcut.undo')}</span>
                    </div>
                    <div className="shortcut-item">
                      <kbd>Cmd/Ctrl + Shift + Z</kbd>
                      <span>{t('shortcut.redo')}</span>
                    </div>
                    <div className="shortcut-item">
                      <kbd>Cmd/Ctrl + A</kbd>
                      <span>{t('shortcut.selectAll')}</span>
                    </div>
                    <div className="shortcut-item">
                      <kbd>Cmd/Ctrl + C</kbd>
                      <span>{t('shortcut.copy')}</span>
                    </div>
                    <div className="shortcut-item">
                      <kbd>Cmd/Ctrl + V</kbd>
                      <span>{t('shortcut.paste')}</span>
                    </div>
                    <div className="shortcut-item">
                      <kbd>Cmd/Ctrl + D</kbd>
                      <span>{t('shortcut.duplicate')}</span>
                    </div>
                    <div className="shortcut-item">
                      <kbd>Delete / Backspace</kbd>
                      <span>{t('shortcut.delete')}</span>
                    </div>
                    <div className="shortcut-item">
                      <kbd>Escape</kbd>
                      <span>{t('shortcut.clearSelection')}</span>
                    </div>
                    <div className="shortcut-item">
                      <kbd>Arrow Left/Right</kbd>
                      <span>{t('shortcut.move1Frame')}</span>
                    </div>
                    <div className="shortcut-item">
                      <kbd>Shift + Arrow</kbd>
                      <span>{t('shortcut.move10Frames')}</span>
                    </div>
                    <div className="shortcut-item">
                      <kbd>Home / End</kbd>
                      <span>{t('shortcut.goToStartEnd')}</span>
                    </div>
                  </div>
                </div>

                {/* Project Info */}
                <div className="settings-section">
                  <h3>{t('settings.project')}</h3>
                  <div className="project-info">
                    <div className="info-row">
                      <span>{t('settings.name')}:</span>
                      <span>{project.name}</span>
                    </div>
                    <div className="info-row">
                      <span>{t('settings.resolution')}:</span>
                      <span>
                        {project.width} x {project.height}
                      </span>
                    </div>
                    <div className="info-row">
                      <span>{t('settings.fps')}:</span>
                      <span>{project.fps}</span>
                    </div>
                    <div className="info-row">
                      <span>{t('settings.duration')}:</span>
                      <span>
                        {(project.durationInFrames / project.fps).toFixed(1)}s (
                        {project.durationInFrames} frames)
                      </span>
                    </div>
                  </div>
                </div>

                {/* Social Connections */}
                {user && (
                  <div className="settings-section">
                    <h3>
                      <Link2 size={16} /> {t('settings.connections')}
                    </h3>
                    <div className="connections-list">
                      {/* Instagram */}
                      <div className="connection-item">
                        <div className="connection-info">
                          <Instagram size={20} className="instagram-icon" />
                          <div className="connection-details">
                            <span className="connection-name">Instagram</span>
                            {instagramStatus?.connected ? (
                              <span className="connection-status connected">
                                @{instagramStatus.instagram_username}
                              </span>
                            ) : (
                              <span className="connection-status">
                                {t('settings.notConnected')}
                              </span>
                            )}
                          </div>
                        </div>
                        {instagramStatus?.connected ? (
                          <button
                            className="connection-btn disconnect"
                            onClick={handleDisconnectInstagram}
                            disabled={isDisconnectingInstagram}
                          >
                            {isDisconnectingInstagram ? (
                              <Loader2 size={14} className="spinning" />
                            ) : (
                              <Unlink size={14} />
                            )}
                            <span>{t('settings.disconnect')}</span>
                          </button>
                        ) : instagramStatus?.unavailable ? (
                          /**
                           * Кнопки нет НАМЕРЕННО — та же причина, что в
                           * модалке публикации: интеграции с Instagram на
                           * сервере не существует, и нажатие не делало
                           * ничего. Настройки — как раз то место, где
                           * человек ищет объяснение, а не пустую кнопку.
                           */
                          <span className="connection-unavailable">
                            {t('publish.instagramUnavailable')}
                          </span>
                        ) : (
                          <button
                            className="connection-btn connect"
                            onClick={handleConnectInstagram}
                            disabled={isConnectingInstagram}
                          >
                            {isConnectingInstagram ? (
                              <Loader2 size={14} className="spinning" />
                            ) : (
                              <Link2 size={14} />
                            )}
                            <span>{t('settings.connect')}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Paywall Modal */}
        <PaywallModal />
      </header>
    </>
  )
}
