import { afterEach, describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { demoNoDb } from '@/core/demoMode'
// eslint-disable-next-line @typescript-eslint/no-var-requires
const {
  sliceFrom,
  sliceBetween,
} = require('../../../scripts/lib/anchored-slice.cjs')

/**
 * THE DEMO PATH OF /start: NO DATABASE, AND STILL THE REAL MENU.
 *
 * Why this file exists. `DEMO_NO_DB` was added so the owner can show the bot
 * from a laptop with no database at all (commit 9032b9fdc, 2026-12-13). The
 * first version of that stub answered with a two-door main menu, and the very
 * next commit (1379a764f) had to restore the real greeting — which means the
 * demo path had already drifted from the product once, on the screen a demo
 * shows first. Nothing tested it: `grep -rl DEMO_NO_DB src/__tests__` was
 * empty before this file.
 *
 * What is pinned here, and why it is pinned as source text rather than by
 * calling the handler: the demo branch is inline inside
 * `bot.command('start', …)` in `registerCommands.ts`, behind a Telegraf bot
 * that reads half the environment at import time. There is no seam to call it
 * without a database, which is exactly the situation the branch exists for.
 * So the facts a demo can break are pinned where they live: which functions
 * the branch sends, with which options, in which order, and what it must not
 * touch.
 *
 * The alternative — extracting the branch into a function so a test could call
 * it — would be a change to the product made for the test. Not done.
 */

const REPO = path.resolve(__dirname, '..', '..', '..')
const COMMANDS = 'src/navigation/registerCommands.ts'
const read = (p: string) => fs.readFileSync(path.join(REPO, p), 'utf8')

/** The demo branch of /start, anchored at both ends. */
function demoBranch(): string {
  const src = read(COMMANDS)
  return sliceBetween(
    sliceFrom(src, 'if (demoNoDb()) {'),
    'if (demoNoDb()) {',
    /*
     * The if-block closes at four spaces; everything inside it is indented six
     * or more, so the first `\n    }` after the anchor is its end and not an
     * inner brace. The `return` is included on purpose: it is what keeps the
     * demo from falling through into the database path.
     */
    '\n    }\n'
  )
}

describe('DEMO_NO_DB is off unless it is exactly on', () => {
  const saved = process.env.DEMO_NO_DB
  afterEach(() => {
    if (saved === undefined) delete process.env.DEMO_NO_DB
    else process.env.DEMO_NO_DB = saved
  })

  it('answers true only for the exact string "true"', () => {
    process.env.DEMO_NO_DB = 'true'
    expect(demoNoDb()).toBe(true)
  })

  it('fails closed for every other spelling, empty and unset', () => {
    /*
     * A demo switch that reads TRUE, 1 or "yes" as on is a switch that can be
     * turned on by a typo in a production environment file. The cost of the
     * strict reading is one confused demo operator; the cost of the loose one
     * is a production bot serving stubbed data to a paying client.
     */
    for (const value of ['TRUE', '1', 'yes', 'on', ' true', 'true ', '']) {
      process.env.DEMO_NO_DB = value
      expect(demoNoDb(), JSON.stringify(value)).toBe(false)
    }
    delete process.env.DEMO_NO_DB
    expect(demoNoDb()).toBe(false)
  })
})

describe('the demo /start shows the product, not a stand-in', () => {
  it('leaves any scene before it speaks, so a repeat /start is not a dead screen', () => {
    const branch = demoBranch()
    expect(branch).toContain('ctx.scene.leave()')
    expect(branch.indexOf('ctx.scene.leave()')).toBeLessThan(
      branch.indexOf('startGreetingText(')
    )
  })

  it('sends the real greeting text and the real keyboard, not a copy', () => {
    const branch = demoBranch()
    /*
     * The drift this catches is the one that already happened: a stub that
     * says "demo" and then shows some other list of doors. The demo must call
     * the same two builders /start calls, or the buttons a client sees in the
     * demo are not the buttons they will get.
     */
    for (const fn of [
      'startGreetingText(',
      'startGreetingKeyboard(',
      'startGreetingPrompt(',
    ]) {
      expect(branch, `demo /start must call ${fn}`).toContain(fn)
    }
    expect(branch).toContain("app: ctx.chat?.type === 'private'")
    /*
     * COUNTED, NOT SEARCHED. `toContain('rubles: true')` passed while the text
     * call was mutated to `false`, because the keyboard call on the next line
     * still had it — measured by mutating the first call and watching eight
     * tests stay green. There are exactly two decisions here: the sentence and
     * the button, and the greeting's own rule is that they may not disagree.
     */
    expect(branch.match(/rubles: true/g) ?? []).toHaveLength(2)
    expect(branch).not.toContain('rubles: false')
    expect(branch.match(/money: true/g) ?? []).toHaveLength(1)
  })

  it('says it is a demo before showing the doors', () => {
    /*
     * The stub note is a promise to the person: nothing here is stored. It has
     * to arrive BEFORE the menu, or the menu reads as a real registration and
     * the note reads as an afterthought.
     */
    const branch = demoBranch()
    const note = branch.indexOf('Демо без базы')
    const menu = branch.indexOf('startGreetingText(')
    expect(note).toBeGreaterThan(-1)
    expect(menu).toBeGreaterThan(-1)
    expect(note).toBeLessThan(menu)
    // Both languages: the demo is not an English-only screen.
    expect(branch).toContain('Demo without a database')
  })

  it('reads and writes no database, directly or through a helper name', () => {
    /*
     * The point of the switch is that /start cannot fail on a missing
     * database. One `getUser(...)` inside this branch would bring the failure
     * back, and the demo would break in the room it was built for.
     */
    const branch = demoBranch()
    const forbidden = [
      /supabase/i,
      /prisma/i,
      /getUserById|findOrCreate|getOrCreateUser|updateUserLanguage/,
      /from\(['"`]users['"`]\)/,
    ]
    for (const pattern of forbidden) {
      expect(branch, `demo /start touched ${pattern}`).not.toMatch(pattern)
    }
  })

  it('answers something honest when Telegram refuses the message', () => {
    const branch = demoBranch()
    /*
     * A demo is exactly where the network is bad. The failure path may not
     * throw — the handler's own catch would then send a second message — and
     * it may not go silent, because a silent bot in a demo looks like a bot
     * that is not working at all.
     */
    expect(branch).toContain('catch (error)')
    expect(branch).toMatch(/ещё раз|try \/start again/) // cyrillic-ok: UI text
    expect(branch).toContain('.catch(() => {')
  })
})

describe('the production path still comes after the switch', () => {
  it('is not reachable while the switch is on', () => {
    /*
     * The branch ends in `return` before any database call. If that return is
     * ever lost, the demo would fall through into the real /start and start
     * writing to whatever database happens to be configured.
     */
    const branch = demoBranch()
    expect(branch.trimEnd().endsWith('return')).toBe(true)
  })
})
