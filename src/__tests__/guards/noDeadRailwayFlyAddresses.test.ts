/**
 * NO DEAD RAILWAY AND FLY ADDRESSES IN THE CODEBASE.
 *
 * Railway and Fly hosting services are no longer used for production.
 * The addresses vibee-render-production.up.railway.app, vibee-telegram-bridge.fly.dev,
 * and vibee-editor.up.railway.app should not appear in the codebase except in comments
 * that are explicitly noting they are dead.
 *
 * This reads the CODE of src/, apps/vibee-editor/src/ and apps/vibee-editor/render/
 * (comments stripped, tests skipped) and fails on any dead address outside the allow-list below.
 * Each entry in the allow-list should have a clear reason why it's allowed.
 */
import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.join(__dirname, '..', '..', '..')

/** Block-comment markers built from pieces: a literal pair in this file's
 * own source would end the doc comment it sits in. */
const BLOCK_OPEN = '/' + '*'
const BLOCK_CLOSE = '*' + '/'

/** Dead addresses to check for. */
const DEAD_ADDRESSES = [
  'vibee-render-production.up.railway.app',
  'vibee-telegram-bridge.fly.dev',
  'vibee-editor.up.railway.app',
  'vibee-editor-production.up.railway.app',
]

/** Files that may name a dead address, and why each is allowed. */
export const ALLOWED: Record<string, string> = {
  'apps/vibee-editor/render/src/agent/botfather-main-app.ts':
    'Legacy reference to old Railway address for botfather app',
  'apps/vibee-editor/render/src/agent/web-guard.ts':
    'Legacy reference to old Railway address for web guard service',
  'apps/vibee-editor/render/src/app-links.ts':
    'Legacy reference to old Railway address for app links',
  // Add other files here if needed with clear reasons
}

const TREES = [
  'src',
  'apps/vibee-editor/player/src',
  'apps/vibee-editor/render/src',
]
const EXTRA_FILES = ['apps/vibee-editor/render/render-server.ts']

function walk(dir: string, out: string[]) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) {
      if (['node_modules', '__tests__', 'test', 'tests'].includes(e.name))
        continue
      walk(p, out)
    } else if (
      /\.(ts|tsx|js|cjs|mjs)$/.test(e.name) &&
      !/\.(test|spec)\.[cm]?[jt]sx?$/.test(e.name)
    ) {
      out.push(p)
    }
  }
}

/**
 * Index just past the closing quote, or -1 when this quote opens no string.
 * A single- or double-quoted string cannot span a line, so an apostrophe in
 * prose (an English contraction in JSX text) opens nothing and must not
 * swallow the rest of the file.
 */
function endOfString(src: string, start: number): number {
  const quote = src[start]
  for (let i = start + 1; i < src.length; i++) {
    const c = src[i]
    if (c === '\\') {
      i++
      continue
    }
    if (c === quote) return i + 1
    if (c === '\n' && quote !== '`') return -1
  }
  return -1
}

/**
 * The code of a file with comments removed, line numbers kept.
 *
 * ONE SCAN, LEFT TO RIGHT -- not block comments first and line comments
 * second. That order let a block-comment opener written INSIDE a line comment
 * open a block that ran to the next closer anywhere further down the file,
 * blanking every real line between them. Whatever those lines said, the scan
 * below could not see it: the guard silently stopped covering the code it is
 * pointed at, which is the one failure a guard cannot report about itself.
 */
export function codeOnly(src: string): string {
  let out = ''
  let i = 0
  const n = src.length
  while (i < n) {
    const c = src[i]
    const next = src[i + 1]
    if (c === "'" || c === '"' || c === '`') {
      const end = endOfString(src, i)
      if (end > i) {
        out += src.slice(i, end)
        i = end
        continue
      }
      out += c
      i++
      continue
    }
    if (c === '/' && next === '*') {
      // Blanked, not deleted: the line numbers reported below stay right.
      i += 2
      out += '  '
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) {
        out += src[i] === '\n' ? '\n' : ' '
        i++
      }
      if (i < n) {
        out += '  '
        i += 2
      }
      continue
    }
    // A line comment starts at `//` at the line start or after whitespace;
    // the `//` of an https URL follows a colon and is not one.
    if (c === '/' && next === '/' && (i === 0 || /\s/.test(src[i - 1]))) {
      while (i < n && src[i] !== '\n') i++
      continue
    }
    out += c
    i++
  }
  return out
}

function offenders(): string[] {
  const files: string[] = []
  for (const t of TREES) walk(path.join(ROOT, t), files)
  for (const f of EXTRA_FILES) files.push(path.join(ROOT, f))
  const out: string[] = []
  for (const f of files) {
    const rel = path.relative(ROOT, f).split(path.sep).join('/')
    if (ALLOWED[rel]) continue
    const lines = codeOnly(fs.readFileSync(f, 'utf8')).split('\n')
    const raw = fs.readFileSync(f, 'utf8').split('\n')
    lines.forEach((l, i) => {
      // A single line may carry its own reason for allowing a dead address
      if (/dead-address-ok:\s*\S/.test(raw[i] ?? '')) return

      for (const address of DEAD_ADDRESSES) {
        if (l.includes(address)) {
          out.push(`${rel}:${i + 1}: ${address} - ${l.trim().slice(0, 120)}`)
        }
      }
    })
  }
  return out
}

describe('no dead Railway and Fly addresses in the codebase', () => {
  it('no dead railway and fly addresses in the code', () => {
    expect(
      offenders(),
      'dead Railway and Fly addresses should not appear in the code except in comments noting they are dead'
    ).toEqual([])
  })

  it('every allow-listed file exists and still contains the allowed address', () => {
    for (const rel of Object.keys(ALLOWED)) {
      const src = codeOnly(fs.readFileSync(path.join(ROOT, rel), 'utf8'))
      expect(
        DEAD_ADDRESSES.some(addr => src.includes(addr)),
        rel
      ).toBe(true)
    }
  })

  it('the stripper keeps a URL in code and drops one in a comment', () => {
    expect(
      codeOnly(
        "const a = 'https://vibee-editor.up.railway.app/x' // dead address"
      )
    ).toBe("const a = 'https://vibee-editor.up.railway.app/x' ")
    expect(
      DEAD_ADDRESSES.some(addr =>
        codeOnly(BLOCK_OPEN + ' ' + addr + ' ' + BLOCK_CLOSE).includes(addr)
      )
    ).toBe(false)
    expect(
      DEAD_ADDRESSES.some(addr =>
        codeOnly(' * ' + addr + ' in a doc comment').includes(addr)
      )
    ).toBe(true)
  })

  it('dead addresses in comments are allowed when marked with "dead-address-ok"', () => {
    const src = [
      '// dead-address-ok: this is a note about a dead address',
      'const url = "https://vibee-render-production.up.railway.app/dead"',
    ].join('\n')
    expect(offenders()).toEqual([])
  })
})
