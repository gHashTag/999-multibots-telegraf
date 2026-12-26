import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

/**
 * player/nginx.conf is the one that serves app.t27.ai (player/Dockerfile);
 * bridge-nginx.test.ts reads the other one. The sign-in frame of t27.ai needs
 * the same exact policy here, with app.t27.ai as the API.
 */
const conf = fs.readFileSync(
  path.resolve(__dirname, '../../nginx.conf'),
  'utf8'
)

const block = (match: string) => {
  const start = conf.indexOf(`\n    location ${match} {\n`)
  return start < 0 ? '' : conf.slice(start, conf.indexOf('\n    }\n', start))
}
const bridge =
  "default-src 'none'; script-src 'self'; connect-src https://app.t27.ai; style-src 'self'; frame-ancestors https://t27.ai"

describe('the nginx of app.t27.ai serves the bridge', () => {
  it.each(['= /bridge', '^~ /bridge/'])('%s: only t27.ai may frame it', at => {
    expect(block(at)).toContain(`Content-Security-Policy "${bridge}" always;`)
    expect(block(at)).toContain('Cache-Control "no-store" always;')
  })
  it('lets nobody frame the consent window', () => {
    expect(block('= /bridge/consent.html')).toContain("frame-ancestors 'none'")
  })
  it('never redirects to its own port', () => {
    expect(conf).toContain('absolute_redirect off;')
  })
})
