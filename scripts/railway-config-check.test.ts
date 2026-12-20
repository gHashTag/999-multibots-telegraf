/**
 * THE MINI APP READ THE BOT'S external-hosting CONFIG, AND EVERY PLAYER CHANGE WAS SKIPPED.
 *
 * 2026-09-17: service `vibee-editor` (Root Directory `apps/vibee-editor`) had
 * its config file set to `/external-hosting.toml`. external-hosting resolves that path from the
 * repository root, so it read the bot's file, watched `src/**`, and answered
 * "No changes to watched files" to every merge that touched only the player.
 *
 * These pin the decisions the check makes, against the real files where it
 * matters: the pattern matcher must agree with how the repository's own
 * external-hosting.toml files are written, or the check reports the wrong merges.
 */
import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

const check = require('./external-hosting-config-check.cjs')

const ROOT = path.resolve(__dirname, '..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

describe('which config a service reads', () => {
  it('flags the exact mistake: a root config for a service with a Root Directory', () => {
    const r = check.configInsideRoot('apps/vibee-editor', '/external-hosting.toml')
    expect(r.ok).toBe(false)
    expect(r.why).toMatch(/outside Root Directory/)
  })

  it('accepts the corrected setting and the render service as it is', () => {
    expect(
      check.configInsideRoot(
        'apps/vibee-editor',
        '/apps/vibee-editor/external-hosting.toml'
      ).ok
    ).toBe(true)
    expect(
      check.configInsideRoot(
        'apps/vibee-editor',
        '/apps/vibee-editor/render/external-hosting.toml'
      ).ok
    ).toBe(true)
  })

  /*
   * A service at the repository root may read any file; whether it is its OWN
   * is the [service] name check, not this one.
   */
  it('does not judge a service without a Root Directory by location', () => {
    expect(check.configInsideRoot(null, '/external-hosting.toml').ok).toBe(true)
    expect(check.configInsideRoot('', '/external-hosting.toml').ok).toBe(true)
  })

  it('does not mistake a sibling folder with a shared prefix for the root', () => {
    expect(
      check.configInsideRoot('apps/vibee', '/apps/vibee-editor/external-hosting.toml').ok
    ).toBe(false)
  })

  it('treats a missing config as a problem, not as fine', () => {
    expect(check.configInsideRoot('apps/vibee-editor', undefined).ok).toBe(
      false
    )
  })
})

describe('reading the repository external-hosting.toml files', () => {
  it("reads the bot's file: its name and the src patterns that caused the skips", () => {
    const bot = check.parseexternal-hostingToml(read('external-hosting.toml'))
    expect(bot.name).toBe('999-multibots-telegraf')
    expect(bot.patterns).toContain('src/**')
    expect(bot.patterns.some((p: string) => p.startsWith('apps/'))).toBe(false)
  })

  it("reads the mini app's own file, multi-line array and comments included", () => {
    const app = check.parseexternal-hostingToml(read('apps/vibee-editor/external-hosting.toml'))
    expect(app.name).toBe('vibee-editor')
    expect(app.patterns).toContain('apps/vibee-editor/player/**')
    expect(app.patterns).toContain('!apps/vibee-editor/player/**/*.test.ts')
  })

  /*
   * Null and [] mean opposite things -- "external-hosting decides" versus "nothing
   * rebuilds this" -- so the difference is pinned on an INVENTED file. It used
   * to be pinned on the render's own config, which was the repository's only
   * patternless service; the moment that service got patterns (2026-09-18,
   * precisely so `tri deploy-config` could check it) this test failed for a
   * reason that had nothing to do with parsing. A test that names a production
   * file as its example of an absence breaks when the absence is fixed.
   */
  it('says null, not an empty list, when a file sets no watchPatterns', () => {
    const none = check.parseexternal-hostingToml(
      ['[build]', 'builder = "DOCKERFILE"', '', '[service]', 'name = "x"'].join(
        '\n'
      )
    )
    expect(none.name).toBe('x')
    expect(none.patterns).toBeNull()
  })

  it('reads the render service, which now declares its own patterns', () => {
    const render = check.parseexternal-hostingToml(
      read('apps/vibee-editor/render/external-hosting.toml')
    )
    expect(render.name).toBe('vibee-render')
    // Both trees the Dockerfile copies, in both spellings.
    expect(render.patterns).toContain('apps/vibee-editor/render/**')
    expect(render.patterns).toContain('apps/vibee-editor/packages/**')
  })
})

describe('does a changed file trigger a deploy', () => {
  const app = check.parseexternal-hostingToml(
    read('apps/vibee-editor/external-hosting.toml')
  ).patterns
  const bot = check.parseexternal-hostingToml(read('external-hosting.toml')).patterns

  /*
   * The files from #2516, which was skipped. Under the bot's patterns they
   * trigger nothing -- that IS the defect -- and under the mini app's own they
   * trigger a build.
   */
  it('a player source change deploys the mini app and not the bot', () => {
    const f = 'apps/vibee-editor/player/src/components/Profile/ConnectCode.tsx'
    expect(check.watched(f, app)).toBe(true)
    expect(check.watched(f, bot)).toBe(false)
  })

  it('a player test alone deploys nothing: the later negation wins', () => {
    const t =
      'apps/vibee-editor/player/src/components/Profile/ConnectCode.test.tsx'
    expect(check.watched(t, app)).toBe(false)
  })

  it('a bot test does not redeploy the bot, a bot source file does', () => {
    expect(check.watched('src/__tests__/money/x.test.ts', bot)).toBe(false)
    expect(check.watched('src/services/crmProactive.ts', bot)).toBe(true)
  })

  it('reads single stars as one path segment', () => {
    expect(check.watched('tsconfig.base.json', ['tsconfig.*.json'])).toBe(true)
    expect(check.watched('a/tsconfig.base.json', ['tsconfig.*.json'])).toBe(
      false
    )
  })

  it('treats a dot as a dot, not as any character', () => {
    expect(check.watched('external-hostingXtoml', ['external-hosting.toml'])).toBe(false)
  })
})
