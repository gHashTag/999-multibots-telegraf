import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * On 2026-12-26 one import of react-dom/server took app.t27.ai down: Vite
 * bundled its Node build, which dies on start ("TextEncoder is not a
 * constructor") before React mounts anything. Tests run in Node and saw nothing.
 */
function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const path = join(dir, e.name)
    if (e.isDirectory()) return e.name === '__tests__' ? [] : sources(path)
    return /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [path] : []
  })
}

describe('the browser bundle', () => {
  it('never imports the server renderer', () => {
    const guilty = sources(join(__dirname, '..')).filter(path =>
      /from ['"]react-dom\/server/.test(readFileSync(path, 'utf8'))
    )
    expect(guilty).toEqual([])
  })
})
