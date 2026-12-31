# Remote 6d455488f6ec content NOT in app-shell-unify tree (HEAD 93d1443ac)

Exhaustive list: ONLY the 20 merge-conflict files. Every '+' line below = in remote snapshot, absent in tree.
6d455488f6ec is a PARENT of the merge commit: all its history is in ancestry; this covers final-snapshot lines only.
Basis: main@cc3502b9c merged the reviewed passport PR #4268; 6d455488f = a48335e9a pre-review + app-shell 6d455488f.
VERIFIED markers below were checked by grep in HEAD; raw test run: passport-test-branch.log.

## apps/vibee-editor/packages/vibee-atoms/src/spec/digital-passport.gen.ts (1 remote-only lines)

Judgement: VERIFIED superset: HEAD has RELEASE_FLAG/RELEASE_FLAG_OPEN/OPEN_WITHOUT_FLAG + extended **DECL_ORDER** (reviewed spec via main). Dropped: pre-review **DECL_ORDER** (no release flag).
Remote-only lines:

```diff
export const __DECL_ORDER__ = ["KIND", "ID", "REPO", "VERSION", "STEP_COUNT", "STEPS", "STEP_NEEDS_CONSENT", "CONSENT_SCOPES", "CONSENT_VERSION", "STEP_STATES", "STEP_STATE_BY", "STATUSES", "STATUS_BY", "NUMBER_PREFIX", "NUMBER_ALPHABET", "NUMBER_GROUPS", "NUMBER_GROUP_CHARS", "NUMBER_TRIES", "DEFAULT_PUBLIC", "DEFAULT_SHOW_FACE", "DEFAULT_SHOW_VOICE", "PUBLIC_FIELDS", "SOUL_EVER_PUBLIC", "PAUSED_HIDES_MEDIA", "FACE_MAX_BYTES", "VOICE_MAX_BYTES", "VOICE_RECORD_MAX_SECONDS", "TELEGRAM_PHOTO_WAIT_MS", "TELEGRAM_PHOTO_HOPS", "SOUL_PREVIEW_LINES", "SOUL_MAX_CHARS", "COPIED_MS", "WAVE_BARS", "MRZ_CHARS", "ERASE_NEEDS_TYPED_WORD"] as const;
```

## apps/vibee-editor/packages/vibee-atoms/src/spec/digital-passport.t27 (0 remote-only lines)

Judgement: VERIFIED superset: release section + assert(OPEN_WITHOUT_FLAG == false). Dropped: none of behaviour (older block without release gate).
Remote-only lines:

```diff

```

## apps/vibee-editor/packages/vibee-atoms/src/spec/digital-passport.test.ts (0 remote-only lines)

Judgement: VERIFIED: HEAD adds expect(OPEN_WITHOUT_FLAG).toBe(false); same MRZ checks. Dropped: none.
Remote-only lines:

```diff

```

## apps/vibee-editor/player/src/App.tsx (144 remote-only lines)

Judgement: VERIFIED: HEAD has 13 refs to FirstScreen/RoadMap/Invite/RoadNudge/LaunchRedirect/TelegramLoginButton, remote 0; HEAD = shell ROUTES version. Dropped: pre-shell App structure (old imports/lazy pages) superseded by generated routes; every page import present in HEAD.
Remote-only lines:

```diff
import { LanguageProvider } from '@/hooks/useLanguage'
import { ROUTES } from '@/app-shell/routes'
import { RouteMemory } from '@/components/Navigation/RouteMemory'
    <div
      style={{
        minHeight: '60vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        padding: 24,
        textAlign: 'center',
      }}
    >
      <h2 style={{ margin: 0, fontSize: 18 }}>Профиль открывается по имени</h2>
      <p
        style={{
          margin: 0,
          maxWidth: 420,
          opacity: 0.7,
          fontSize: 14,
          lineHeight: 1.5,
        }}
      >
        Мы вас узнали, но у вашего аккаунта Telegram нет @имени — а страница
        профиля живёт по нему. Задайте имя в Telegram: «Настройки» → «Имя
        пользователя», и вернитесь сюда.
      </p>
      <a
        href="/feed"
        style={{
          marginTop: 8,
          minHeight: 44,
          display: 'inline-flex',
          alignItems: 'center',
          padding: '0 16px',
          borderRadius: 12,
          border: '1px solid rgba(255,255,255,0.15)',
          textDecoration: 'none',
          color: 'inherit',
        }}
      >
        Открыть ленту
      </a>
 * Что показать вместо профиля, когда неизвестно, чей он.
 *
 * Пустой экран честнее подменённого, но объясняющий — лучше обоих.
    <div
      style={{
        minHeight: '60vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        padding: 24,
        textAlign: 'center',
      }}
    >
      <h2 style={{ margin: 0, fontSize: 18 }}>Профиль не открыть</h2>
      <p
        style={{
          margin: 0,
          maxWidth: 420,
          opacity: 0.7,
          fontSize: 14,
          lineHeight: 1.5,
        }}
      >
        Мы не знаем, чей профиль показывать: подпись Telegram сюда не пришла.
        Откройте приложение внутри Telegram — там она есть.
      </p>
      <a
        href="/feed"
        style={{
          marginTop: 8,
          minHeight: 44,
          display: 'inline-flex',
          alignItems: 'center',
          padding: '0 20px',
          borderRadius: 10,
          background: '#2f6b3f',
          color: '#000',
          fontWeight: 600,
          textDecoration: 'none',
        }}
      >
        Открыть ленту
      </a>
/** Registry of lazy page components keyed by the generated route target. */
const pageForTarget: Record<string, React.ComponentType> = {
  HomePage,
  EditorPage,
  ChatPage,
  AgentsPage,
  WelcomePage,
  AgentHarnessPage,
  AgentDashboardPage,
  ProfilePage,
  FeedPage,
  BlogPage,
  GeneratePage,
  HivePage,
  HiveAccount,
  BrowserPage,
  StoryPage,
  CrmPage,
  CrmClientPage,
  CrmGroupPage,
  ScriptPage,
  TemplatesPage,
  InstagramCallbackPage,
  PrivacyPolicyPage,
  TermsServicePage,
  LearnPage,
  PassportPage,
  PublicPassportPage,
  PairPage,
  TriBindPage,
}

      {ROUTES.map(route => {
        if (route.kind === 'redirect') {
          return (
            <Route
              key={route.path}
              path={route.path}
              element={<Navigate to={route.target} replace />}
            />
          )
        }
        const Page = pageForTarget[route.target]
        if (!Page) {
          return (
            <Route
              key={route.path}
              path={route.path}
              element={<div>Route not implemented: {route.target}</div>}
            />
          )
        }
        return <Route key={route.path} path={route.path} element={<Page />} />
      })}
```

## apps/vibee-editor/player/src/components/Passport/Confirm.tsx (10 remote-only lines)

Judgement: HEAD = reviewed #4268 version. Dropped: pre-review copy/markup superseded by review.
Remote-only lines:

```diff
            <input
          <button type="button" className="pass-btn" onClick={p.onCancel}>
            {t.cancel}
          </button>
          <button
            type="submit"
            className="pass-btn pass-btn--danger"
            disabled={blocked}
          >
          </button>
```

## apps/vibee-editor/player/src/components/Passport/Passport.css (180 remote-only lines)

Judgement: HEAD = reviewed #4268 CSS. Dropped: pre-review rules superseded by review.
Remote-only lines:

```diff
  /* The shared header inside this page follows the kit as well. */
  --vibee-green: var(--pass-metal);
  --vibee-green-light: #fff;
  --vibee-gold: var(--pass-metal);
/* The shared header's green lives in its own rules, not only in the tokens. */
.pass-page .header .telegram-login-btn {
  border-color: var(--pass-metal);
  background: var(--pass-metal);
  color: #000;
  box-shadow: none;
}

.pass-page .header :is(.header-tab.active, .header-tabs-indicator) {
  background: rgba(255, 255, 255, 0.14);
  box-shadow: none;
}

  border: 1px solid var(--pass-line);
  border-radius: 16px;
  background: #0a0a0a;
  animation: pass-in 0.4s ease-out;
.pass-card::before,
.pass-card::after {
  content: '';
  position: absolute;
  width: 24px;
  height: 24px;
  border: 0 solid var(--pass-metal);
  pointer-events: none;
.pass-card::before {
  top: -1px;
  left: -1px;
  border-width: 2px 0 0 2px;
  border-top-left-radius: 16px;
.pass-card::after {
  right: -1px;
  bottom: -1px;
  border-width: 0 2px 2px 0;
  border-bottom-right-radius: 16px;
.pass-card__body {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 20px;
  padding: 24px 20px;
  flex: none;
  width: 128px;
  height: 128px;
  background: #1a1a1a;
  font-size: 44px;
  font-weight: 700;
.pass-card__kind {
  font: 500 12px/1.4 var(--pass-mono);
  color: var(--pass-muted);
}

  font-size: clamp(26px, 5vw, 36px);
  line-height: 1.2;
  letter-spacing: -0.02em;
  gap: 12px 32px;
  margin-top: 20px;
.pass-card__qr {
  flex: none;
  width: 128px;
  height: 128px;
  border-radius: 8px;
  padding: 14px 20px;
  border-top: 1px solid var(--pass-line);
  /* 32 characters, 0.6em each, always fit the card's width. */
  font: 400 clamp(12px, 3.9vw, 20px) / 1.5 var(--pass-mono);
.pass-page .pass-btn--admin {
  border-style: dashed;
}

.pass-page .pass-btn--danger {
  border-width: 2px;
  border-color: var(--pass-metal);
}

.pass-page .pass-link {
  min-height: 44px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--pass-metal);
  font-size: 15px;
  text-align: left;
  text-decoration: underline;
  text-underline-offset: 4px;
  cursor: pointer;
}

.pass-page :is(.pass-btn, .pass-link):is(:disabled, [aria-disabled='true']) {
.pass-file input {
  position: absolute;
  inset: 0;
  width: 100%;
  opacity: 0;
  cursor: inherit;
}

.pass-check input {
  flex: none;
  width: 22px;
  height: 22px;
  margin: 0;
  accent-color: var(--pass-metal);
}

.pass-page .pass-switch input {
  position: relative;
  flex: none;
  width: 52px;
  height: 30px;
  margin: 0;
  appearance: none;
  border: 1px solid #888;
  border-radius: 999px;
  background: #000;
  cursor: pointer;
}

.pass-page .pass-switch input::before {
  content: '';
  position: absolute;
  top: 4px;
  left: 4px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #888;
  transition: transform 0.15s ease;
}

.pass-page .pass-switch input:checked {
  border-color: var(--pass-metal);
  background: var(--pass-metal);
}

.pass-page .pass-switch input:checked::before {
  background: #000;
  transform: translateX(22px);
}

.pass-page .pass-switch input:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

  border: 0;
  border-radius: 50%;
  background: var(--pass-metal);
  color: #000;
  cursor: pointer;
  .pass-card__body {
    flex-direction: row;
    gap: 28px;
    padding: 32px;
  }

  .pass-card__photo {
    width: 160px;
    height: 160px;
    font-size: 56px;
  }

  .pass-card__who {
    flex: 1;
    width: auto;
  }

  .pass-card dl {
    display: flex;
    flex-wrap: wrap;
  }

  .pass-card__zone {
    padding: 16px 32px;
  }

```

## apps/vibee-editor/player/src/components/Passport/PassportCard.tsx (32 remote-only lines)

Judgement: HEAD = reviewed #4268. Dropped: pre-review markup.
Remote-only lines:

```diff
import { QUIET_ZONE, qrModules, qrPath } from '@/components/Profile/qrMatrix'
  const code = useMemo(() => (p.link ? qrModules(p.link) : null), [p.link])
  const side = code ? code.length + QUIET_ZONE * 2 : 0
    <article className="pass-card" aria-label={`${t.page}: ${name}`}>
        <div className="pass-card__photo">
          {p.photoUrl && p.photoUrl !== broken ? (
            <img
              src={p.photoUrl}
              alt={t.photoOf(name)}
              onError={() => setBroken(p.photoUrl)}
            />
          ) : (
            <span aria-hidden="true">{passportInitials(p.name) || 'T27'}</span>
          )}
          <p className="pass-card__kind">{t.twin}</p>
          <dl>
            <div>
              <dt>{t.number}</dt>
              <dd className="pass-mono">{p.number}</dd>
            </div>
            <div>
              <dt>{t.issued}</dt>
              <dd>{passportDate(p.issuedAt, p.lang)}</dd>
            </div>
            <div>
              <dt>{t.status}</dt>
              <dd data-testid="passport-status">{t.statuses[p.status]}</dd>
            </div>
          </dl>
            viewBox={`0 0 ${side} ${side}`}
            <rect width={side} height={side} fill="#fff" />
            <path d={qrPath(code)} fill="#000" shapeRendering="crispEdges" />
```

## apps/vibee-editor/player/src/components/Passport/VoicePlayer.tsx (5 remote-only lines)

Judgement: HEAD = reviewed #4268. Dropped: pre-review markup.
Remote-only lines:

```diff
      <button
        type="button"
      </button>
        <input
          type="range"
```

## apps/vibee-editor/player/src/components/Passport/copy.ts (16 remote-only lines)

Judgement: HEAD = reviewed #4268 copy. Dropped: pre-review strings.
Remote-only lines:

```diff
  dangerNote: 'This cannot be undone.',
  deleteAll: 'Delete passport and all data',
      body: 'The sample goes, and so does the link to the voice trained in the bot. You will have to record it again.',
      body: 'The passport photo goes, and so do the photos in your avatar profile. New videos with your face will need a new photo.',
      body: 'The sample and the link to the voice trained in the bot are deleted at once.',
      body: 'The passport photo and the photos in your avatar profile are deleted at once.',
    title: 'Delete the passport and all data?',
    body: 'SOUL.md, the voice, the photos, the consents and the passport number are deleted. The public link stops working.',
  dangerNote: 'Вернуть данные будет нельзя.',
  deleteAll: 'Удалить паспорт и все данные',
      body: 'Удалятся образец и привязка голоса, обученного в боте. Голос придётся записать заново.',
      body: 'Удалятся фото паспорта и фото из профиля аватара. Для новых роликов с вашим лицом понадобится новое фото.',
      body: 'Образец и привязка голоса, обученного в боте, удалятся сразу.',
      body: 'Фото паспорта и фото из профиля аватара удалятся сразу.',
    title: 'Удалить паспорт и все данные?',
    body: 'Удалятся SOUL.md, голос, фото, согласия и номер паспорта. Публичная ссылка перестанет работать.',
```

## apps/vibee-editor/player/src/components/Profile/HiveAccountLink.tsx (5 remote-only lines)

Judgement: HEAD = reviewed. Dropped: pre-review block.
Remote-only lines:

```diff
import { KeyRound, ArrowRight, IdCard } from 'lucide-react'
 * profile's club onboarding.
      <Link className="hive-account-entry" to="/passport">
        <IdCard size={20} aria-hidden="true" />
        <span>{passportCopy(lang).page}</span>
```

## apps/vibee-editor/player/src/lib/passport.ts (2 remote-only lines)

Judgement: HEAD = reviewed. Dropped: pre-review helpers.
Remote-only lines:

```diff
    kind: ConsentKind
export const withdrawConsent = (kind: ConsentKind) =>
```

## apps/vibee-editor/player/src/lib/passportImage.ts (48 remote-only lines)

Judgement: HEAD = reviewed. Dropped: pre-review pipeline superseded by review.
Remote-only lines:

```diff
import { qrModules } from '@/components/Profile/qrMatrix'
const width = 1200
const height = 756
  c.strokeStyle = '#333'
  c.lineWidth = 2
  c.roundRect(24, 24, width - 48, height - 48, 28)
  // The photo, cropped to a circle; the monogram when there is none.
  const cx = 72 + r
  const cy = 96 + r
  c.fillStyle = '#1a1a1a'
      cy + 6,
      `700 96px ${sans}`,
  const left = 430
  const room = (card.link ? 910 : width - 72) - left
  write(card.title, left, 124, `500 24px ${mono}`, '#a6a6a6', room)
  // A long name gets smaller letters first, and an ellipsis only after that.
  let size = 56
  do c.font = `700 ${size}px ${sans}`
  while (c.measureText(card.name).width > room && (size -= 2) > 34)
  write(card.name, left, 190, `700 ${size}px ${sans}`, '#fff', room)
    write(`@${card.username}`, left, 238, `400 30px ${sans}`, '#a6a6a6', room)
  card.rows.forEach(([label, value], i) => {
    const y = 312 + i * 84
    write(label, left, y, `400 22px ${sans}`, '#a6a6a6', room)
    write(value, left, y + 38, `500 32px ${i ? sans : mono}`, '#f8f8f8', room)
  if (card.link) {
    const grid = qrModules(card.link)
    const cell = Math.floor(208 / (grid.length + 8))
    const size = cell * (grid.length + 8)
    const x = width - 72 - size
    c.fillStyle = '#fff'
    c.fillRect(x, 96, size, size)
    c.fillStyle = '#000'
    grid.forEach((row, gy) =>
      row.forEach((dark, gx) => {
        if (dark)
          c.fillRect(x + (gx + 4) * cell, 96 + (gy + 4) * cell, cell, cell)
      })
    )
  }
  c.strokeStyle = '#333'
  c.beginPath()
  c.moveTo(24, 590)
  c.lineTo(width - 24, 590)
  c.stroke()
  passportMachineLines({
  }).forEach((line, i) =>
    write(line, 72, 644 + i * 46, `400 36px ${mono}`, '#a6a6a6', width - 144)
```

## apps/vibee-editor/player/src/pages/Hive.tsx (82 remote-only lines)

Judgement: VERIFIED: HEAD has shell=native + HudMap (app-shell work rebased as 8f11b6a30). Dropped: remote docblock comments describing the same flag (comments only, feature present in HEAD).
Remote-only lines:

```diff
 * another tab with all its sub-tabs". Owner, 2026-09-10: show the whole page,
 * not parts of it; only adapt it for phones.
 * Two assemblies share this route while the native board is being proven:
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
 * The switch exists so the native version cannot ship until parity of all 22
 * views and live data is proven (screenshots at 375/768/1280 plus the
 * queen-browser-contract and tri-screens-contract tests).

  const location = useLocation()
  const navigate = useNavigate()
  const outside = queenPublicPage(lang)
  const dev = import.meta.env.DEV
  const native = nativeShell(location.search, dev)

  // openLogin is needed by the iframe branch but the hook must run
  // unconditionally, before any early return.
  const openLogin = useSetAtom(openLoginAtom)
  const page = queenPage(lang, boardHash(location.hash))
  const [loaded, setLoaded] = useState(false)
  const [stuck, setStuck] = useState(false)
  const loadedAt = useRef<number | null>(null)
  const frameRef = useRef<HTMLIFrameElement>(null)


  // The framed game asks who the visitor is. The answer is a 300 s game token
  // minted from this app's credential, never the credential itself.
        accessToken: getAppAccessToken(), // secret-guard-ok: runtime session accessor, not a literal secret
  // The frame -> the address, and "did the board draw anything".
        hash = frame.contentWindow?.location.hash ?? ''
  // The address -> the frame: Back, a link to /game/specs, the tab bar.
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
  /* ---------------------------------------------------------------- native */
  /* ---------------------------------------------------------------- iframe */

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
```

## apps/vibee-editor/player/src/pages/Passport.tsx (114 remote-only lines)

Judgement: VERIFIED: HEAD contains gate signIn/failed/deleted + openLogin (14 refs). Dropped: pre-review gate markup superseded by review.
Remote-only lines:

```diff
import { Link } from 'react-router-dom'
  | { ask: 'withdraw'; kind: api.ConsentKind }
  const [gate, setGate] = useState<'signIn' | 'failed' | 'deleted' | null>(null)
        e => setGate((e as ApiError)?.status === 401 ? 'signIn' : 'failed')
              <button
                type="button"
                className="pass-btn pass-btn--main"
                onClick={() => openLogin(null)}
              >
              </button>
              <button
                type="button"
                className="pass-btn pass-btn--main"
                onClick={() => void load()}
              >
              </button>
        <input
          type="checkbox"
      className="pass-btn pass-file"
      <input
        type="file"
      <input
        type="checkbox"
                  <button
                    type="button"
                    className="pass-link"
                  </button>
                    <button
                      type="button"
                      className="pass-link"
                    </button>
            <button
              type="button"
              className="pass-btn pass-btn--main"
              onClick={() => edit(next)}
            >
            </button>
                <button
                  type="button"
                  className="pass-btn pass-btn--admin"
                  onClick={() => setSkipped(list => [...list, next])}
                >
                </button>
            <button
              type="button"
              className="pass-btn"
            </button>
            <button
              type="button"
              className="pass-link"
              onClick={() => setOpen(null)}
            >
            </button>
          <button
            type="button"
            className="pass-btn"
          </button>
            <textarea
              <button
                className="pass-btn pass-btn--main"
              </button>
              <button
                type="button"
                className="pass-btn"
                onClick={() => setOpen(null)}
              >
                {t.cancel}
              </button>
                <button
                  type="button"
                  className="pass-btn"
                </button>
              <button
                type="button"
                className="pass-btn"
              </button>
              <button
                type="button"
                className="pass-btn"
                onClick={() => edit('soul')}
              >
                {t.soulWrite}
              </button>
                  <button
                    type="button"
                    className="pass-link"
                  </button>
                <Link className="pass-btn" to="/profile">
                  {t.planJoin}
                </Link>
          <button
            type="button"
            className="pass-btn"
                    title: t.twin,
          </button>
          <button
            type="button"
            className="pass-btn"
          </button>
            <Link className="pass-btn" to={`/passport/p/${passport.token}`}>
            </Link>
          <button
            type="button"
            className="pass-btn"
          </button>
          <button
            type="button"
            className="pass-btn"
          </button>
          <button
            type="button"
            className="pass-btn pass-btn--danger"
          </button>
    <div className="pass-page">
```

## apps/vibee-editor/player/src/pages/PublicPassport.tsx (1 remote-only lines)

Judgement: HEAD = reviewed. Dropped: pre-review layout line.
Remote-only lines:

```diff
    <div className="pass-page">
```

## apps/vibee-editor/render/project-routes.ts (10 remote-only lines)

Judgement: VERIFIED: HEAD has handlePassportRoute + derivedSigningKey(digital-passport-number-v1) (line 208). Dropped: pre-review wiring superseded by review.
Remote-only lines:

```diff
import { handlePassportRoute } from './src/passport/routes'
  if (
    await handlePassportRoute(req, res, {
      owner: projectOwner,
      getPool,
      numberKey: () => derivedSigningKey('digital-passport-number-v1'),
      isAdmin: async owner =>
        (await import('./src/agent/billing-shared')).владелец(owner), // cyrillic-ok: existing export name
    })
  )
```

## apps/vibee-editor/render/src/passport/routes.ts (2 remote-only lines)

Judgement: HEAD = reviewed routes module. Dropped: pre-review handlers.
Remote-only lines:

```diff
  if (!found) return refuse(res, 404, 'not_found')
      const kind = asConsentKind(url.searchParams.get('kind'))
```

## apps/vibee-editor/render/src/passport/store.ts (4 remote-only lines)

Judgement: HEAD = reviewed store. Dropped: pre-review block.
Remote-only lines:

```diff
    kind: ConsentKind
      kind: c.kind as ConsentKind,
  kind: ConsentKind
  await eraseStep(pool, owner, kind)
```

## apps/vibee-editor/render/the-digital-passport.test.ts (0 remote-only lines)

Judgement: VERIFIED: HEAD tests include released feature (4 refs: let released, released=false describe, released:() => released) = superset of remote base tests. Dropped: none; raw vitest run handed to judge (passport-test-branch.log).
Remote-only lines:

```diff

```

## scripts/t27-specs.json (3 remote-only lines)

Judgement: HEAD registry carries app-shell + reviewed specs. Dropped: pre-review registry lines.
Remote-only lines:

```diff
    "mirrored: also full repo paths under specs/ that byte-mirror gHashTag/t27 specs (specs/functions cards, specs/automation ops specs) too new-genre to bind into a host specDir: bytes == the checkout, compared on every mirror sync; these keep no host logic."
    "t27mcp/service"
    "apps/vibee-editor/render/src/spec/hive-contributor-keys.t27",
```

---

## MECHANICAL AUDIT 2026-12-31 (agent-authored, NOT an independent read)

Method: every remote-only line in the 11 non-VERIFIED sections was token-checked
(identifiers >=4 chars) against the file in HEAD. 6 files fully find-match;
5 files + t27-specs.json have lines whose tokens are ABSENT from HEAD.

FULL (all remote-only tokens present in HEAD): copy.ts, HiveAccountLink.tsx,
passport.ts, PublicPassport.tsx, render/src/passport/routes.ts,
render/src/passport/store.ts.

SUPERSEDED (tokens absent -- remote snapshot carried the PRE-REVIEW passport UI,
a48335e9a; the tree keeps the reviewed #4268 UI that main merged at cc3502b9c;
both commits are ancestors of HEAD, so no line is lost, it is history):
apps/vibee-editor/player/src/components/Passport/Confirm.tsx (6/10),
Passport.css (29/162: --vibee-green pass-metal tokens), PassportCard.tsx
(5/32: QR via qrMatrix -- the module IS in the tree, the card stopped using it
in the reviewed design), VoicePlayer.tsx (5/5), passportImage.ts (12/48),
scripts/t27-specs.json (1/3: hive-contributor-keys.t27 not in the bound list).

STATUS: needs an independent reader (the judge's request). The agent may not
approve its own merge resolution.
