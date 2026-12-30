import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { TECTONIC_CACHE, commandFor } from './paper'

/*
 * TECTONIC IN THE IMAGE (chat-studio.t27 v5, PAPER_IN; the hdl-run lesson).
 * The compile runs behind `unshare -rn`: NO network at run time. Tectonic's
 * first compile downloads a ~200 MB bundle — so the bundle must be baked at
 * build time, the Cyrillic fonts must be in the image, and a probe must
 * compile there. An image without this is not "no PDF", it is a compiler
 * that was never run: the paper.ts answer for a missing tectonic says
 * exactly that ("not installed in the image").
 */

const dockerfile = readFileSync(join(__dirname, '../../Dockerfile'), 'utf8')

describe('the render image carries the paper compiler', () => {
  it('tectonic is installed from its release, per TARGETARCH, like deno', () => {
    expect(dockerfile).toContain('tectonic-typesetting/tectonic/releases')
    expect(dockerfile).toContain('-unknown-linux-musl.tar.gz')
    const archLine = dockerfile
      .split('\n')
      .filter(l => l.includes('TEX_ARCH'))
      .join('\n')
    expect(archLine).toMatch(/TARGETARCH.*aarch64/)
    expect(dockerfile).toMatch(/TECTONIC_VERSION=\d+\.\d+\.\d+/)
  })

  it('the Cyrillic font loop has its fonts: DejaVu, Liberation, PT', () => {
    expect(dockerfile).toContain('fonts-dejavu')
    expect(dockerfile).toContain('fonts-liberation')
    expect(dockerfile).toContain('fonts-pt')
  })

  it('the bundle is baked into TECTONIC_CACHE and a probe compiles at build', () => {
    expect(dockerfile).toContain(TECTONIC_CACHE)
    expect(dockerfile).toContain('XDG_CACHE_HOME=' + TECTONIC_CACHE)
    // the probe compiles with the same command shape the sandbox runs
    expect(commandFor('/tmp/texprobe').args.slice(-4)).toEqual([
      'tectonic',
      '-X',
      'compile',
      '/tmp/texprobe/main.tex',
    ])
    expect(dockerfile).toMatch(/tectonic -X compile \S+probe\.tex/)
    expect(dockerfile).toMatch(/test -s \S+probe\.pdf/)
    expect(dockerfile).toMatch(/chmod -R a\+rX \S+tectonic-cache/)
  })
})
