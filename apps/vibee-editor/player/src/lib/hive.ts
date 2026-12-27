/**
 * The game's address. One function, imported by the page and by the test, so
 * a moved page is changed in one place and the test tells us if it was not.
 *
 * ON THIS ORIGIN, NOT ON t27.ai (owner, 2026-09-26: "embed the Queen's board
 * into the app"). The same board is built into this server at /queen/
 * (Dockerfile stage `queen`, pinned QUEEN_REF), so the tab frames THAT copy:
 * one origin, one session -- the board reads the session the app wrote, no
 * token hop through the bridge -- and one address the person sees,
 * app.t27.ai/game (it was /queen until 2026-10-01; that address and /hive
 * still lead here). A top-level visit to /queen/ is sent to /game by nginx,
 * so the board never shows without the app around it.
 *
 * The hash route is hers: `#/queen` is the board inside her single-page
 * site. The language rides in `?lang=` before the hash, because that is where
 * her page reads it (gHashTag/trinity, `apps/website/src/i18n/context.tsx`),
 * and only these codes; any other she would ignore, so it is sent as her
 * default.
 */
const QUEEN_LANGS = ['en', 'ru', 'de', 'zh', 'es']

export function queenPage(lang: string, hash = ''): string {
  const code = QUEEN_LANGS.includes(lang) ? lang : 'en'
  return `/queen/?lang=${code}${boardHash(hash)}`
}

/**
 * The board's own view from the app's address: app.t27.ai/queen#/queen?tab=
 * tri&screen=chat opens THAT view in the frame. Only her `#/queen` routes are
 * passed on; anything else is her front page.
 */
export function boardHash(hash: string): string {
  return /^#\/queen(?:[/?][^\s<>"']*)?$/.test(hash) ? hash : '#/queen'
}

/**
 * THE GAME'S OWN ADDRESS, ONE PER VIEW (owner, 2026-10-01: "every tab must
 * have its own unique link", "rename the main page to app.t27.ai/game").
 *
 * The board writes its view into its OWN hash, #/queen?tab=kanban, inside the
 * frame -- so the app's address said /queen whatever was open, and a link to
 * the kanban could not be sent. The app's address now carries the view as a
 * path: /game/kanban is #/queen?tab=kanban, and every other key of hers rides
 * along as the query (/game/tri?screen=chat). These two functions are the
 * whole mapping; the page only calls them.
 */
export const GAME_PATH = '/game'

/** A view name as her `?tab=` accepts it: lower-case letters (queenHud HUD_VIEWS). */
const GAME_TAB = /^[a-z]{1,16}$/

/** The app's address for the frame's hash, or null for a hash that is not her board. */
export function gamePathFor(hash: string): string | null {
  const m = /^#\/queen(?:\?(.*))?$/.exec(hash)
  if (!m || boardHash(hash) !== hash) return null
  const query = new URLSearchParams(m[1] ?? '')
  const tab = query.get('tab')
  query.delete('tab')
  if (tab !== null && !GAME_TAB.test(tab)) return null
  const rest = query.toString()
  return `${GAME_PATH}${tab ? `/${tab}` : ''}${rest ? `?${rest}` : ''}`
}

/** The frame's hash for an app address: /game/kanban?x=1 -> #/queen?tab=kanban&x=1. */
export function frameHashFor(pathname: string, search: string): string {
  const tab = /^\/game\/([a-z]{1,16})\/?$/.exec(pathname)?.[1]
  const query = new URLSearchParams(search)
  query.delete('tab')
  const rest = query.toString()
  const params = [tab ? `tab=${tab}` : '', rest].filter(Boolean).join('&')
  return boardHash(params ? `#/queen?${params}` : '#/queen')
}

/** The same board on its public site: the way out when the frame is blank. */
export function queenPublicPage(lang: string): string {
  const code = QUEEN_LANGS.includes(lang) ? lang : 'en'
  return `https://t27.ai/?lang=${code}#/queen`
}

/**
 * WHO THE VISITOR IS, FOR THE GAME FRAMED BY THIS TAB.
 *
 * The game asks with `{v:1, type:'tri-identity-request', nonce}`. The player
 * answers with a 300 s game token minted from its own credential, never with
 * that credential: /api/auth/game-token takes the credential and returns a
 * token that /mcp accepts only from https://t27.ai, only for identity tools.
 *
 * The same request and reply shapes as the bridge page for a top-level game
 * (public/bridge/bridge.js), minus `consent-required`: here the person is
 * inside their own app, so no click is asked.
 *
 * Credential, the same precedence as apiFetch's authHeaders: signed Telegram
 * initData when present, otherwise the browser session's Bearer. Never an
 * agent key, and no cookies. While the server's LAUNCH_BOT_IDS is unset it
 * refuses initData; that refusal reaches the game as `unavailable` with the
 * server's code (game_token_launch_bots_unset).
 */
export const GAME_ORIGIN = 'https://t27.ai'

type Reply<S extends string, Extra = unknown> = {
  v: 1
  type: 'tri-identity'
  nonce: string
  state: S
} & Extra

export type IdentityReply =
  | Reply<'signed-out'>
  | Reply<
      'signed-in',
      { game_token: string; expires_in: number; telegram_id: string }
    >
  | Reply<'unavailable', { code: string }>

export interface PlayerCredential {
  initData: string
  accessToken: string
}

/** The nonce of a well-formed identity request, or null for anything else. */
export function identityRequestNonce(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null
  const request = data as { v?: unknown; type?: unknown; nonce?: unknown }
  if (request.v !== 1 || request.type !== 'tri-identity-request') return null
  const { nonce } = request
  if (typeof nonce !== 'string' || !nonce || nonce.length > 128) return null
  return nonce
}

export async function mintForGame(
  nonce: string,
  credential: PlayerCredential,
  apiBase: string,
  fetchImpl: typeof fetch = fetch
): Promise<IdentityReply> {
  const base = { v: 1, type: 'tri-identity', nonce } as const
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  if (credential.initData) {
    headers['X-Telegram-Init-Data'] = credential.initData
  } else if (credential.accessToken) {
    headers.Authorization = `Bearer ${credential.accessToken}`
  } else {
    return { ...base, state: 'signed-out' }
  }
  try {
    const response = await fetchImpl(`${apiBase}/api/auth/game-token`, {
      method: 'POST',
      credentials: 'omit',
      cache: 'no-store',
      headers,
      body: JSON.stringify({ aud: GAME_ORIGIN }),
    })
    const body = (await response.json().catch(() => ({}))) as {
      game_token?: unknown
      expires_in?: unknown
      telegram_id?: unknown
      error?: unknown
    }
    if (
      response.ok &&
      typeof body.game_token === 'string' &&
      typeof body.expires_in === 'number' &&
      typeof body.telegram_id === 'string'
    ) {
      return {
        ...base,
        state: 'signed-in',
        game_token: body.game_token,
        expires_in: body.expires_in,
        telegram_id: body.telegram_id,
      }
    }
    const code = !response.ok
      ? typeof body.error === 'string'
        ? body.error
        : `http_${response.status}`
      : 'bad_response'
    return { ...base, state: 'unavailable', code }
  } catch {
    return { ...base, state: 'unavailable', code: 'network' }
  }
}

/**
 * The game, signed out inside the Hive, asks the page to sign the visitor in
 * instead of navigating the whole app away: `{v:1, type:'t27-app',
 * kind:'sign-in'}`.
 */
export function isSignInRequest(data: unknown): boolean {
  if (!data || typeof data !== 'object') return false
  const message = data as { v?: unknown; type?: unknown; kind?: unknown }
  return (
    message.v === 1 && message.type === 't27-app' && message.kind === 'sign-in'
  )
}

/**
 * Answers identity requests from the game frame only: `event.source` must be
 * that frame's window and `event.origin` exactly https://t27.ai. The reply
 * goes back to the same window with targetOrigin https://t27.ai, and is
 * dropped if `frame()` no longer returns that window (the page replaced the
 * frame, or it has left the Queen). A sign-in request passing the same checks
 * calls `onSignIn`. Returns the unsubscribe.
 *
 * THE SIGN-IN REQUEST ALSO COMES FROM THIS PAGE'S OWN ORIGIN. Since the tab
 * frames the board built into this server at /queen/ (queenPage above), the
 * frame's origin is `ownOrigin`, not https://t27.ai. Checking only
 * GAME_ORIGIN dropped every request: the board's "Sign in" button did nothing
 * at all on app.t27.ai/game (measured 2026-10-02). Only the sign-in request is
 * widened -- it opens a modal on this page and carries nothing. A same-origin
 * board reads the session itself and never needs a game token, so minting
 * stays https://t27.ai only.
 */
export function answerIdentityRequests(options: {
  win: Pick<Window, 'addEventListener' | 'removeEventListener'>
  frame: () => Window | null | undefined
  credential: () => PlayerCredential
  apiBase: string
  fetchImpl?: typeof fetch
  onSignIn?: () => void
  /** This page's origin; the board framed from /queen/ shares it. */
  ownOrigin?: string
}): () => void {
  const { win, frame, credential, apiBase, fetchImpl, onSignIn, ownOrigin } =
    options
  const onMessage = (event: MessageEvent) => {
    const target = frame()
    if (!target || event.source !== target) return
    if (isSignInRequest(event.data)) {
      if (
        event.origin === GAME_ORIGIN ||
        (!!ownOrigin && event.origin === ownOrigin)
      ) {
        onSignIn?.()
      }
      return
    }
    if (event.origin !== GAME_ORIGIN) return
    const nonce = identityRequestNonce(event.data)
    if (nonce === null) return
    void mintForGame(nonce, credential(), apiBase, fetchImpl).then(reply => {
      if (frame() === target) target.postMessage(reply, GAME_ORIGIN)
    })
  }
  win.addEventListener('message', onMessage)
  return () => win.removeEventListener('message', onMessage)
}

/**
 * Whether the page around this one is this same app. A frame of another
 * origin (Telegram, t27.ai) throws on read, and is not us.
 */
export function framedByThisApp(win: Window = window): boolean {
  try {
    return (
      win.parent !== win && win.parent.location.origin === win.location.origin
    )
  } catch {
    return false
  }
}

/**
 * Whether the frame that asked for /queen/ holds the app instead: a server
 * without the board answers with the app's index.html, whose router moves to
 * /game. An empty frame (about:blank has the path "blank") is neither.
 */
export function isAppNotBoard(framePath: string | undefined): boolean {
  return !!framePath?.startsWith('/') && !framePath.startsWith('/queen/')
}
