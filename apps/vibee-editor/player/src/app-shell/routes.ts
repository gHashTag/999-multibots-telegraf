// Generated from specs/app-shell.t27 by scripts/generate-app-shell.mjs.
// Do not edit by hand -- change the spec and regenerate.

export type RouteKind = 'page' | 'redirect'

export interface Route {
  path: string
  kind: RouteKind
  target: string
  lazyChunk: string | undefined
  note: string
}

export interface Redirect301 {
  from: string
  to: string
  code: string
  note: string
}

/** Single source of truth for the app shell routes. */
export const ROUTES: readonly Route[] = [
  {
    path: '/',
    kind: 'page',
    target: '/feed',
    lazyChunk: undefined,
    note: 'root opens the feed (remembered place or feed)',
  },
  {
    path: '/home',
    kind: 'page',
    target: 'HomePage',
    lazyChunk: undefined,
    note: 'marketing landing',
  },
  {
    path: '/feed',
    kind: 'page',
    target: 'FeedPage',
    lazyChunk: undefined,
    note: 'feed',
  },
  {
    path: '/blog',
    kind: 'page',
    target: 'BlogPage',
    lazyChunk: undefined,
    note: 't27.ai blog via RSS proxy',
  },
  {
    path: '/search',
    kind: 'redirect',
    target: '/crm?tab=leads',
    lazyChunk: undefined,
    note: 'old leads address -> CRM section',
  },
  {
    path: '/editor',
    kind: 'redirect',
    target: '/generate/editor',
    lazyChunk: undefined,
    note: 'old editor address',
  },
  {
    path: '/generate',
    kind: 'redirect',
    target: '/generate/script',
    lazyChunk: undefined,
    note: 'no tab -> script',
  },
  {
    path: '/generate/script',
    kind: 'page',
    target: 'ScriptPage',
    lazyChunk: undefined,
    note: 'script generator',
  },
  {
    path: '/generate/editor',
    kind: 'page',
    target: 'EditorPage',
    lazyChunk: undefined,
    note: 'video editor',
  },
  {
    path: '/generate/:tab',
    kind: 'page',
    target: 'GeneratePage',
    lazyChunk: undefined,
    note: 'generator tabs',
  },
  {
    path: '/game/account',
    kind: 'page',
    target: 'HiveAccount',
    lazyChunk: undefined,
    note: 'board account',
  },
  {
    path: '/game/*',
    kind: 'page',
    target: 'HivePage',
    lazyChunk: undefined,
    note: "Queen's board (was /queen, /hive until 2026-10-01)",
  },
  {
    path: '/queen',
    kind: 'redirect',
    target: '/game',
    lazyChunk: undefined,
    note: 'old board address -> /game (candidate for 301)',
  },
  {
    path: '/hive',
    kind: 'redirect',
    target: '/game',
    lazyChunk: undefined,
    note: 'old hive address -> /game (candidate for 301)',
  },
  {
    path: '/hive/*',
    kind: 'redirect',
    target: '/game',
    lazyChunk: undefined,
    note: 'old hive addresses with path -> /game (candidate for 301)',
  },
  {
    path: '/browser',
    kind: 'page',
    target: 'BrowserPage',
    lazyChunk: undefined,
    note: "person's own browser (KeptBrowser)",
  },
  {
    path: '/story',
    kind: 'page',
    target: 'StoryPage',
    lazyChunk: undefined,
    note: 'stories/cassettes',
  },
  {
    path: '/crm',
    kind: 'page',
    target: 'CrmPage',
    lazyChunk: undefined,
    note: 'CRM',
  },
  {
    path: '/crm/:clientId',
    kind: 'page',
    target: 'CrmClientPage',
    lazyChunk: undefined,
    note: 'client workspace',
  },
  {
    path: '/crm/:clientId/chat',
    kind: 'page',
    target: 'ChatPage',
    lazyChunk: undefined,
    note: 'client chat',
  },
  {
    path: '/crm/g/:chatId/chat',
    kind: 'page',
    target: 'CrmGroupPage',
    lazyChunk: undefined,
    note: 'group chat, read-only',
  },
  {
    path: '/templates',
    kind: 'page',
    target: 'TemplatesPage',
    lazyChunk: undefined,
    note: 'templates',
  },
  {
    path: '/welcome',
    kind: 'page',
    target: 'WelcomePage',
    lazyChunk: undefined,
    note: 'welcome',
  },
  {
    path: '/agents',
    kind: 'page',
    target: 'AgentsPage',
    lazyChunk: undefined,
    note: 'agents',
  },
  {
    path: '/agents/connect',
    kind: 'page',
    target: 'AgentHarnessPage',
    lazyChunk: undefined,
    note: 'agent connection',
  },
  {
    path: '/agents/:agentId/work',
    kind: 'page',
    target: 'ChatPage',
    lazyChunk: undefined,
    note: 'agent work',
  },
  {
    path: '/agents/:agentId',
    kind: 'page',
    target: 'AgentDashboardPage',
    lazyChunk: undefined,
    note: 'agent dashboard',
  },
  {
    path: '/chat',
    kind: 'page',
    target: 'ChatPage',
    lazyChunk: undefined,
    note: 'chat',
  },
  {
    path: '/instagram/callback',
    kind: 'page',
    target: 'InstagramCallbackPage',
    lazyChunk: undefined,
    note: 'Instagram callback',
  },
  {
    path: '/privacy-policy',
    kind: 'page',
    target: 'PrivacyPolicyPage',
    lazyChunk: undefined,
    note: 'privacy policy',
  },
  {
    path: '/terms-service',
    kind: 'page',
    target: 'TermsServicePage',
    lazyChunk: undefined,
    note: 'terms',
  },
  {
    path: '/terms-of-service',
    kind: 'page',
    target: 'TermsServicePage',
    lazyChunk: undefined,
    note: 'terms alias',
  },
  {
    path: '/learn',
    kind: 'page',
    target: 'LearnPage',
    lazyChunk: undefined,
    note: 'learning',
  },
  {
    path: '/profile',
    kind: 'redirect',
    target: '/:username',
    lazyChunk: undefined,
    note: 'profile by name',
  },
  {
    path: '/pair',
    kind: 'page',
    target: 'PairPage',
    lazyChunk: undefined,
    note: 'pairing code',
  },
  {
    path: '/passport',
    kind: 'page',
    target: 'PassportPage',
    lazyChunk: undefined,
    note: 'digital passport',
  },
  {
    path: '/passport/p/:token',
    kind: 'page',
    target: 'PublicPassportPage',
    lazyChunk: undefined,
    note: 'public passport page',
  },
  {
    path: '/tri/bind',
    kind: 'page',
    target: 'TriBindPage',
    lazyChunk: undefined,
    note: 'wallet binding',
  },
  {
    path: '/:username',
    kind: 'page',
    target: 'ProfilePage',
    lazyChunk: undefined,
    note: 'user profile',
  },
] as const

/** Permanent (301) redirects from old addresses, applied by the server (Caddy / nginx). */
export const REDIRECTS_301: readonly Redirect301[] = [
  {
    from: '/queen',
    to: '/game',
    code: '301',
    note: 'old board, top-level document only (static /queen/ assets are the board itself -- do not touch)',
  },
  { from: '/hive', to: '/game', code: '301', note: 'old hive root' },
  {
    from: '/hive/:tab',
    to: '/game/:tab',
    code: '301',
    note: 'old hive tab keeps its view',
  },
  {
    from: '/hive/*',
    to: '/game',
    code: '301',
    note: 'old hive addresses with path (fallback)',
  },
] as const

/** Canonical addresses the site, bots and docs link to. */
export const LINKS: readonly { section: string; url: string; note: string }[] =
  [
    {
      section: 'game',
      url: 'https://app.t27.ai/game',
      note: 'board (replaces /queen and /hive)',
    },
    {
      section: 'board-app',
      url: 'https://app.t27.ai/queen/',
      note: 'board embedded in the app (frame)',
    },
    {
      section: 'board-public',
      url: 'https://t27.ai/#/queen',
      note: 'board on the public site (hash routing)',
    },
    {
      section: 'signin-return',
      url: 'https://app.t27.ai/queen/#/queen',
      note: 'return target after sign-in (hive.ts form)',
    },
    {
      section: 'signin-return-app',
      url: 'https://t27.ai/#/queen',
      note: 'return target on the public site',
    },
    {
      section: 'links',
      url: 'https://app.t27.ai/s/:kind/:id',
      note: 'session/document/task links (t27os share)',
    },
  ] as const

/** Origin this shell serves. */
export const ORIGIN = 'https://app.t27.ai'

/** Shell parts shared by every route. */
export const SHELL_PARTS: readonly string[] = [
  'header',
  'nav',
  'theme',
  'session-state',
]

/** Shell theme. */
export const THEME = 'black-metal'
