/**
 * THE SHOP'S MODE, READ FROM THE ENV -- payment-sandbox.t27.
 *
 * Every rule here is the spec's and arrives compiled: `mode_of_words` decides
 * the mode, `enabled_of` and `test_flag_of` say what a switch's word means
 * (payment-sandbox.logic.ts). This file is the plumbing in front of them: it
 * names the env variables the owner writes and hands the spec their values.
 *
 *   PAY_MODE              off | sandbox | live  (the word, fail closed)
 *   PAY_ENABLED           the switch that predates the word
 *   ROBOKASSA_TEST_MODE   the test flag that predates the word
 *
 * It lives beside the spec's host, not inside a rail, so the rouble rail, the
 * TON rail and the Stars cashier all read one answer and cannot drift apart.
 */
import { modeOfWords } from '../spec/payment-sandbox.logic'

/** The env word, as the spec reads it: an env value ends in whitespace, and
 *  whitespace is not part of a word. Nothing is decided here. */
const word = (v: string | undefined): string => String(v ?? '').trim()

/**
 * The mode the shop runs on: MODE_OFF, MODE_SANDBOX or MODE_LIVE
 * (payment-sandbox.gen). An empty or unknown PAY_MODE is OFF: the mode nobody
 * wrote must never be a mode that charges.
 */
export function payMode(env: NodeJS.ProcessEnv = process.env): number {
  return modeOfWords(
    word(env.PAY_MODE),
    word(env.PAY_ENABLED),
    word(env.ROBOKASSA_TEST_MODE)
  )
}
