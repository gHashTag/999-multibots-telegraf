// Types for scripts/og-pages.mjs, the one table of preview cards.
// Same pattern as test-gate-verdict.d.mjs beside its .mjs: the script is
// plain node, the host (player/src/__tests__/og-pages.test.ts) is typed.

export interface OgCard {
  slug: string
  loc: string
  kicker: string
  title: string
  desc: string
}

export const ROOT: string
export const PLAYER: string
export const SITE_ORIGIN: string
export const CARD_W: number
export const CARD_H: number
export const INK: {
  ground: string
  text: string
  accent: string
  gold: string
  muted: string
  border: string
}
export const HOME: OgCard
export const PAGES: OgCard[]
export const ALL: OgCard[]

export function imageSrc(p: OgCard): string
export function imageUrl(p: OgCard): string
export function swapsFor(p: OgCard): Array<[string, string]>
export function nginxBlock(): string
export function trianglePaths(): string[]
export function cardStyle(
  p: OgCard,
  i: number
): { accent: string; turn: string; size: number; title: number }
export function htmlFor(p: OgCard, i: number): string
export function allCardsExist(): OgCard[]
