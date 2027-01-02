import { describe, expect, it } from 'vitest'
import * as PAY from './payment-sandbox.gen'
import {
  enabledOf,
  marksSandbox,
  modeLegacy,
  modeOf,
  modeOfEnv,
  modeOfWords,
  noticeWord,
  robokassaTest,
  revenueCounts,
  screenSaysMode,
  starsOffered,
  testFlagOf,
  tonNetwork,
  wordOf,
} from './payment-sandbox.logic'
import { payMode } from '../agent/pay-mode'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * payment-sandbox.t27 against the host: every vector the spec speaks, run
 * against the compiled bodies the host calls (payment-sandbox.logic.ts), plus
 * the env reading the host does in front of them.
 *
 * The road itself -- order rows, URLs, notices, nets, the Stars cashier -- is
 * in src/agent/a-sandbox-marks-the-payments-and-live-does-not.test.ts.
 */

const { WORD_OFF, WORD_SANDBOX, WORD_LIVE, MODE_OFF, MODE_SANDBOX, MODE_LIVE } =
  PAY

describe('payment-sandbox.t27 against the host', () => {
  it('the word names the mode and anything else is off', () => {
    expect(modeOf(WORD_SANDBOX)).toBe(MODE_SANDBOX)
    expect(modeOf(WORD_LIVE)).toBe(MODE_LIVE)
    expect(modeOf(WORD_OFF)).toBe(MODE_OFF)
    expect(modeOf('')).toBe(MODE_OFF)
    expect(modeOf('Live')).toBe(MODE_OFF)
    expect(modeOf('prod')).toBe(MODE_OFF)
    expect(modeOf('sandbox ')).toBe(MODE_OFF)
  })

  it('the old switches map onto the same rule and the word wins', () => {
    expect(modeLegacy(false, false)).toBe(MODE_OFF)
    expect(modeLegacy(false, true)).toBe(MODE_OFF)
    expect(modeLegacy(true, false)).toBe(MODE_LIVE)
    expect(modeLegacy(true, true)).toBe(MODE_SANDBOX)
    expect(modeOfEnv(WORD_SANDBOX, true, false)).toBe(MODE_SANDBOX)
    expect(modeOfEnv(WORD_LIVE, true, true)).toBe(MODE_LIVE)
    expect(modeOfEnv(WORD_OFF, true, true)).toBe(MODE_OFF)
    expect(modeOfEnv('', true, true)).toBe(MODE_SANDBOX)
    expect(modeOfEnv('', false, true)).toBe(MODE_OFF)
    // The written word decides; PAY_ENABLED speaks only when no word is written.
    expect(modeOfEnv(WORD_LIVE, false, false)).toBe(MODE_LIVE)
  })

  it('the sandbox marks the rouble url and live never', () => {
    expect(robokassaTest(MODE_SANDBOX)).toBe(true)
    expect(robokassaTest(MODE_LIVE)).toBe(false)
    expect(robokassaTest(MODE_OFF)).toBe(false)
    expect(PAY.IS_TEST_PARAM).toBe('IsTest')
    expect(PAY.IS_TEST_VALUE).toBe('1')
  })

  it('the ton net follows the mode', () => {
    expect(tonNetwork(MODE_SANDBOX)).toBe(PAY.NET_TESTNET)
    expect(tonNetwork(MODE_LIVE)).toBe(PAY.NET_MAINNET)
    expect(tonNetwork(MODE_OFF)).toBe(PAY.NET_NONE)
    expect(PAY.NET_TESTNET).not.toBe(PAY.NET_MAINNET)
  })

  it('stars is offered on every screen except a sandbox one', () => {
    expect(starsOffered(MODE_LIVE)).toBe(true)
    expect(starsOffered(MODE_SANDBOX)).toBe(false)
    // The shop's off switch is not this law's business: the Stars cashier has
    // answered without PAY_ENABLED since before the mode existed, and the pay
    // screen offers nothing at all when the shop is off.
    expect(starsOffered(MODE_OFF)).toBe(true)
  })

  it('a sandbox order is marked and is never revenue', () => {
    expect(marksSandbox(MODE_SANDBOX)).toBe(true)
    expect(marksSandbox(MODE_LIVE)).toBe(false)
    expect(marksSandbox(MODE_OFF)).toBe(false)
    expect(revenueCounts(true)).toBe(false)
    expect(revenueCounts(false)).toBe(true)
    expect(noticeWord(true)).toBe(PAY.SANDBOX_MARK)
    expect(noticeWord(false)).toBe('')
  })

  it('the screen names the mode in sandbox only', () => {
    expect(screenSaysMode(MODE_SANDBOX)).toBe(true)
    expect(screenSaysMode(MODE_LIVE)).toBe(false)
    expect(screenSaysMode(MODE_OFF)).toBe(false)
  })

  it('the offer names the mode in the words the owner writes, and they read back', () => {
    expect(wordOf(MODE_SANDBOX)).toBe(WORD_SANDBOX)
    expect(wordOf(MODE_LIVE)).toBe(WORD_LIVE)
    expect(wordOf(MODE_OFF)).toBe(WORD_OFF)
    expect(modeOf(wordOf(MODE_SANDBOX))).toBe(MODE_SANDBOX)
    expect(modeOf(wordOf(MODE_LIVE))).toBe(MODE_LIVE)
    expect(modeOf(wordOf(MODE_OFF))).toBe(MODE_OFF)
  })

  it("the shop switch is read from the owner's words", () => {
    expect(enabledOf('1')).toBe(true)
    expect(enabledOf('true')).toBe(true)
    expect(enabledOf('YES')).toBe(true)
    expect(enabledOf('On')).toBe(true)
    expect(enabledOf('')).toBe(false)
    expect(enabledOf('0')).toBe(false)
    expect(enabledOf('OFF')).toBe(false)
    expect(enabledOf('No')).toBe(false)
    expect(enabledOf('FALSE')).toBe(false)
    expect(enabledOf('off by')).toBe(true)
  })

  it("the test flag is read from the owner's words", () => {
    expect(testFlagOf('1')).toBe(true)
    expect(testFlagOf('TRUE')).toBe(true)
    expect(testFlagOf('yes')).toBe(true)
    expect(testFlagOf('On')).toBe(true)
    expect(testFlagOf('')).toBe(false)
    expect(testFlagOf('2')).toBe(false)
    expect(testFlagOf('oneline')).toBe(false)
    expect(testFlagOf('off')).toBe(false)
  })

  it('the three words an env carries answer the mode', () => {
    expect(modeOfWords(WORD_SANDBOX, '1', '0')).toBe(MODE_SANDBOX)
    expect(modeOfWords(WORD_LIVE, '', '')).toBe(MODE_LIVE)
    expect(modeOfWords(WORD_OFF, '1', '1')).toBe(MODE_OFF)
    expect(modeOfWords('', '1', '1')).toBe(MODE_SANDBOX)
    expect(modeOfWords('', '1', '')).toBe(MODE_LIVE)
    expect(modeOfWords('', 'off', '1')).toBe(MODE_OFF)
    expect(modeOfWords('', '', '1')).toBe(MODE_OFF)
    expect(modeOfWords('', '0', 'true')).toBe(MODE_OFF)
  })

  it('the host reads the same answer from the names the owner writes', () => {
    expect(payMode({ PAY_MODE: 'sandbox' })).toBe(MODE_SANDBOX)
    expect(payMode({ PAY_MODE: 'live' })).toBe(MODE_LIVE)
    expect(payMode({ PAY_MODE: 'SANDBOX' })).toBe(MODE_OFF) // the words are the words
    expect(payMode({ PAY_MODE: 'sandbox\n' })).toBe(MODE_SANDBOX) // a file's newline is not the word
    expect(payMode({ PAY_MODE: 'nonsense', PAY_ENABLED: '1' })).toBe(MODE_OFF)
    expect(payMode({ PAY_ENABLED: '1', ROBOKASSA_TEST_MODE: '1' })).toBe(
      MODE_SANDBOX
    )
    expect(payMode({ PAY_ENABLED: '1' })).toBe(MODE_LIVE) // the fact #4282 measured
    expect(payMode({})).toBe(MODE_OFF)
    expect(payMode({ PAY_ENABLED: '0', PAY_MODE: 'live' })).toBe(MODE_LIVE)
  })

  it('the host restates none of the words the spec owns', () => {
    const srcOf = (f: string) =>
      readFileSync(join(__dirname, f), 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '')
    for (const f of [
      '../agent/course-checkout.ts',
      '../agent/club-membership.ts',
      '../agent/pay-mode.ts',
    ]) {
      const src = srcOf(f)
      expect(src).not.toMatch(/q\.set\('IsTest'/)
      expect(src).not.toMatch(/['"]mainnet['"]/)
      expect(src).not.toMatch(/['"]testnet['"]/)
      expect(src).not.toMatch(/['"]SANDBOX['"]/)
    }
  })
})
