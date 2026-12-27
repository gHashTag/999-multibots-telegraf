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

/** A block with its nested blocks, comments and blank lines left out. */
const braced = (text: string, head: string) => {
  const start = text.indexOf(`${head} {\n`)
  if (start < 0) return `no ${head}`
  let depth = 0
  const body: string[] = []
  for (const line of text.slice(start).split('\n')) {
    const rule = line.trim()
    if (!rule || rule.startsWith('#')) continue
    body.push(rule)
    if (rule.endsWith('{')) depth += 1
    if (rule === '}') depth -= 1
    if (depth === 0) break
  }
  return body.join('\n')
}

/**
 * The board (issue 4241). queen-nginx.test.ts holds every rule of it on the
 * other config; here only one thing can go wrong, that the two differ.
 */
describe('the nginx of app.t27.ai serves the board', () => {
  const template = fs.readFileSync(
    path.resolve(__dirname, '../../../nginx/default.conf.template'),
    'utf8'
  )
  it.each([
    'location ^~ /queen/',
    'map $uri $queen_hashed_name',
    'map $arg_v $queen_tagged_url',
    'map $queen_hashed_name$queen_tagged_url $queen_asset_cache',
  ])('%s is the one the board was written for', head => {
    expect(braced(conf, head)).toContain('{')
    expect(braced(conf, head)).toBe(braced(template, head))
  })
  it('/queen opens the app, never the board without its folder', () => {
    expect(braced(conf, 'location = /queen')).toContain(
      'try_files /index.html =404;'
    )
  })
})
