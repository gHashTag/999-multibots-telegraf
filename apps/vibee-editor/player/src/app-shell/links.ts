// Generated from specs/app-shell.t27 by scripts/generate-app-shell.mjs.
// Do not edit by hand -- change the spec and regenerate.

export interface Link {
  section: string
  url: string
  note: string
}

export const LINKS: readonly Link[] = [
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

export const ORIGIN = 'https://app.t27.ai'
