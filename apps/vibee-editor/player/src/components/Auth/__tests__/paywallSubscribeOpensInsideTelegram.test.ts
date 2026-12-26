/**
 * THE PAYWALL'S PAY BUTTON STAYS INSIDE TELEGRAM.
 *
 * It called window.open('https://telegram.me/t27ai_bot?...') directly. From a
 * mini app webview that either gets blocked or dumps the person into an
 * external browser -- and the subscribe intent (`subscribe_<plan>_<method>`)
 * travels with them either way, but the funnel they came from does not.
 * lib/telegram's openTelegramLink routes t.me URLs through
 * Telegram.WebApp.openTelegramLink, which keeps the handoff inside Telegram;
 * the raw window.open stays as the fallback for a plain browser tab.
 * The package cards (since replaced by AllAgentsCard.tsx) already did exactly this for agent package orders.
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'

const src = readFileSync('src/components/Auth/PaywallModal.tsx', 'utf8')

describe('paywall subscribe handoff', () => {
  it('builds the subscribe_ intent on t.me, never telegram.me', () => {
    expect(src).toContain('https://t.me/t27ai_bot?start=subscribe_')
    expect(src).not.toContain('telegram.me/t27ai_bot')
  })

  it('routes through openTelegramLink with a window.open fallback', () => {
    expect(src).toContain("import { openTelegramLink } from '@/lib/telegram'")
    expect(src).toContain('if (!openTelegramLink(telegramUrl))')
    expect(src).toContain('window.open(telegramUrl, ')
  })
})
