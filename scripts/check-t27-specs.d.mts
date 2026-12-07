// Types for scripts/check-t27-specs.mjs, so a TypeScript test can import it.
export interface Problem {
  spec: string
  law: string
  what: string
}
export const ROOT: string
export const FOOTER: string
export const REPO: string
export function specConsts(text: string): Map<string, unknown>
export function specTests(
  text: string
): Array<{ title: string; line: number; braced: boolean; body: string }>
export function genModule(text: string): {
  header: string
  consts: Map<string, unknown>
  declOrder: string[] | null
  structOrder: string[] | null
  notEmitted: unknown[] | null
}
export function checkSpec(o: {
  file: string
  spec: string
  gen: string | null
  test: string | null
  hostFiles?: Array<{ path: string; text: string }>
  ignore?: string
  /** <id>.logic.ts beside the spec (scripts/t27-logic.mjs), or null. */
  logic?: string | null
  /** Named as debt in scripts/t27-specs.json "mirrored". */
  mirrored?: boolean
  /** A bare mirror: keeps the checkout's bytes, ASCII is its only law here. */
  bare?: boolean
}): Problem[]
/** The spec fns a logic file names in __NOT_LOWERED__ (none when unreadable). */
export function notLoweredOf(logic: string | null): string[]
export function readManifest(root?: string): {
  hosts: Array<{ root: string; specDir: string }>
  unbound: string[]
  mirrored?: string[]
  foreign: string[]
  citedMissing: string[]
}
export function checkRepo(o?: {
  root?: string
  t27?: string | null
  run?: boolean
}): Problem[]
export function readTestReport(out: string): {
  tests: number | null
  fail: number | null
  failed: string[]
}
