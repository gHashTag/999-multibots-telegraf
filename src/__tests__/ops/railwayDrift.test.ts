/**
 * The evening of 2026-09-21/22, replayed as data: each way "merged" failed to
 * become "shipped", and the states that must NOT raise an alarm.
 */
import { describe, it, expect } from 'vitest'
// @ts-expect-error -- a plain .mjs script, no types
import { anomalyOf, STALL_MS } from '../../../scripts/external-hosting-drift.mjs'

const NOW = Date.parse('2026-09-21T18:30:00Z')
const HEAD = 'daf4216fa0000000000000000000000000000000'
const d = (status: string, createdAt: string, commit: string | null) => ({
  status,
  createdAt,
  commit,
})

describe('external-hosting drift', () => {
  it('FAILING: the newest build failed its healthcheck, prod stuck on the old one (#2741)', () => {
    const a = anomalyOf({
      name: '999-multibots-telegraf',
      deploys: [
        d('FAILED', '2026-09-21T17:01:26Z', 'bd936370d'),
        d('SUCCESS', '2026-09-21T16:06:01Z', 'd03886501'),
      ],
      mainHead: 'bd936370d',
      mainHeadAtMs: NOW - 5 * 60_000,
      nowMs: NOW,
    })
    expect(a).toMatch(/FAILING.*bd936370d.*FAILED.*still on d03886501/)
  })

  it('STALLED: main moved on and external-hosting never named it', () => {
    const a = anomalyOf({
      name: 'vibee-render',
      deploys: [
        d('SKIPPED', '2026-09-21T16:06:02Z', 'd03886501'),
        d('SUCCESS', '2026-09-21T15:46:28Z', '425833a6d'),
      ],
      mainHead: HEAD,
      mainHeadAtMs: NOW - STALL_MS - 60_000,
      nowMs: NOW,
    })
    expect(a).toMatch(/STALLED.*daf4216fa.*21 min old/)
  })

  it('a fresh merge is not a stall yet', () => {
    expect(
      anomalyOf({
        name: 'vibee-render',
        deploys: [d('SUCCESS', '2026-09-21T16:00:00Z', 'd03886501')],
        mainHead: HEAD,
        mainHeadAtMs: NOW - 5 * 60_000,
        nowMs: NOW,
      })
    ).toBeNull()
  })

  it('a build in progress is not a stall', () => {
    expect(
      anomalyOf({
        name: 'vibee-render',
        deploys: [
          d('BUILDING', '2026-09-21T18:29:00Z', null),
          d('SUCCESS', '2026-09-21T16:00:00Z', 'd03886501'),
        ],
        mainHead: HEAD,
        mainHeadAtMs: NOW - STALL_MS - 60_000,
        nowMs: NOW,
      })
    ).toBeNull()
  })

  it('SKIPPED on main head is healthy: external-hosting saw it and nothing it watches changed', () => {
    expect(
      anomalyOf({
        name: 'vibee-editor',
        deploys: [
          d('SKIPPED', '2026-09-21T18:10:16Z', HEAD),
          d('SUCCESS', '2026-09-21T16:06:01Z', 'd03886501'),
        ],
        mainHead: HEAD,
        mainHeadAtMs: NOW - 60 * 60_000,
        nowMs: NOW,
      })
    ).toBeNull()
  })

  it('a failed build that a later success replaced is history, not an alarm', () => {
    expect(
      anomalyOf({
        name: 'vibee-render',
        deploys: [
          d('SUCCESS', '2026-09-21T16:53:11Z', null),
          d('FAILED', '2026-09-21T16:52:25Z', null),
        ],
        mainHead: HEAD,
        mainHeadAtMs: NOW - 5 * 60_000,
        nowMs: NOW,
      })
    ).toBeNull()
  })
})

/*
 * A copy run from the OS temp dir must still RUN. On macOS /var links to
 * /private/var, and the first version compared URLs literally: main() never
 * ran and the process exited 0 having checked nothing -- the daily task runs
 * exactly such a copy. With no token it must say so and exit 2.
 */
describe('run from a temp copy, as the daily task does', () => {
  it.each(['external-hosting-drift.mjs', 'external-hosting-sources-check.mjs'])(
    '%s speaks and exits 2 without a token -- never a silent 0',
    async script => {
      const { mkdtempSync, copyFileSync, rmSync } = await import('node:fs')
      const { tmpdir } = await import('node:os')
      const path = await import('node:path')
      const { spawnSync } = await import('node:child_process')
      const root = path.resolve(__dirname, '../../..')
      const dir = mkdtempSync(path.join(tmpdir(), 'drift-copy-'))
      try {
        for (const f of ['external-hosting-drift.mjs', 'external-hosting-sources-check.mjs']) {
          copyFileSync(path.join(root, 'scripts', f), path.join(dir, f))
        }
        const run = spawnSync(process.execPath, [path.join(dir, script)], {
          cwd: root,
          env: { PATH: process.env.PATH ?? '', HOME: dir },
          encoding: 'utf8',
        })
        expect(run.stdout).toMatch(/no (external-hosting )?token/)
        expect(run.status).toBe(2)
      } finally {
        rmSync(dir, { recursive: true, force: true })
      }
    }
  )
})

/*
 * The CLI's accessToken expires overnight and the CLI refreshes it itself on
 * any command. Read raw from the file it answered "Not Authorized" at 02:57
 * on 2026-09-22. freshToken lets the CLI refresh a token near expiry.
 */
describe('freshToken', () => {
  it.each([
    ['expired', -60, 'fresh-token'],
    ['valid for an hour', 3600, 'old-token'],
  ])('a token that is %s', async (_label, inSeconds, expected) => {
    const { mkdtempSync, mkdirSync, writeFileSync, chmodSync, rmSync } =
      await import('node:fs')
    const { tmpdir } = await import('node:os')
    const path = await import('node:path')
    const { spawnSync } = await import('node:child_process')
    const root = path.resolve(__dirname, '../../..')
    const home = mkdtempSync(path.join(tmpdir(), 'rw-home-'))
    try {
      mkdirSync(path.join(home, '.external-hosting'))
      const cfg = path.join(home, '.external-hosting/config.json')
      const nowS = Math.floor(Date.now() / 1000)
      writeFileSync(
        cfg,
        JSON.stringify({
          user: {
            accessToken: 'old-token',
            tokenExpiresAt: nowS + Number(inSeconds),
          },
        })
      )
      // A stand-in `external-hosting` that does what the CLI does: rewrite the token.
      const bin = path.join(home, 'bin')
      mkdirSync(bin)
      writeFileSync(
        path.join(bin, 'external-hosting'),
        `#!/bin/sh\necho called >> "${home}/calls"\nprintf '%s' '{"user":{"accessToken":"fresh-token","tokenExpiresAt":${nowS + 3600}}}' > "${cfg}"\n`
      )
      chmodSync(path.join(bin, 'external-hosting'), 0o755)
      const run = spawnSync(
        process.execPath,
        [
          '-e',
          `import('${path.join(root, 'scripts/external-hosting-sources-check.mjs')}').then(m => console.log(m.freshToken()))`,
        ],
        {
          env: { PATH: `${bin}:${process.env.PATH}`, HOME: home },
          encoding: 'utf8',
        }
      )
      expect(run.stdout.trim()).toBe(expected)
      const { existsSync } = await import('node:fs')
      expect(existsSync(path.join(home, 'calls'))).toBe(
        expected === 'fresh-token'
      )
    } finally {
      rmSync(home, { recursive: true, force: true })
    }
  })
})
