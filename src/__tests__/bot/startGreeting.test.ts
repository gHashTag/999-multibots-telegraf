import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import {
  startGreetingText,
  startGreetingPrompt,
  startGreetingKeyboard,
} from '@/navigation/helpers/startGreeting'
import {
  ACTION_PREFIX,
  isKnownAction,
} from '@/navigation/helpers/actionButtons'
import { CLUB_CARD } from '@/navigation/helpers/clubCard'
import { SUPPORT_HANDLE, supportMention } from '@/config/support'
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { sliceFrom } = require('../../../scripts/lib/anchored-slice.cjs')

/**
 * THE /start GREETING AND THE PAYMENT DOORS.
 *
 * Owner, 2026-09-09: "improve the greeting on /start and more buttons about
 * the project, so a person picks WHAT and WHOM right away"; "add payment in
 * rubles, by choice, or in crypto -- find every payment type and wire it";
 * "talk to a person -- fix the name to t27_dev, that is me".
 *
 * Three things can go quietly wrong here: a button whose press lands nowhere,
 * a web_app link whose start_param the mini app does not map, and a greeting
 * that promises in words what the rules forbid.
 */

const REPO = path.resolve(__dirname, '..', '..', '..')
const read = (...p: string[]) => fs.readFileSync(path.join(REPO, ...p), 'utf8')

type Btn = {
  text: string
  callback_data?: string
  web_app?: { url: string }
}
const flat = (kb: ReturnType<typeof startGreetingKeyboard>): Btn[] =>
  kb.reply_markup.inline_keyboard.flat() as Btn[]

describe('the greeting text', () => {
  /*
   * WHAT THE FIRST SCREEN SAYS THIS IS (owner, 2026-09-20): an AGI game built
   * by digital twins of real people. It used to name the product -- "Trinity"
   * -- which told a stranger nothing about why to stay, and this test pinned
   * that name, so the rename was a failing test rather than a silent drift.
   * What is worth pinning is the PROMISE, not the branding: the twin, the
   * game, and the open board it is played on.
   */
  it('says what this is, names every door, and greets by name', () => {
    const ru = startGreetingText(true, 'Дмитрий', { rubles: true })
    const en = startGreetingText(false, 'Dmitrii', { rubles: true })
    expect(ru).toContain('Дмитрий')
    expect(en).toContain('Dmitrii')
    for (const t of [ru, en]) {
      expect(t).toContain('t27')
      expect(t).toMatch(/AGI/)
    }
    expect(ru).toMatch(/двойник/i) // cyrillic-ok: UI text assertion
    expect(en).toMatch(/twin/i)
    for (const w of ['Агент', 'Клуб', 'Профиль', 'рублями', 'криптой']) {
      expect(ru).toContain(w)
    }
    for (const w of ['Agent', 'Club', 'Profile', 'roubles', 'crypto']) {
      expect(en).toContain(w)
    }
    // The Hive text was deliberately removed from /start; neither language
    // should bring it back.
    expect(ru).not.toContain('Улей')
    expect(en).not.toContain('Hive')
    expect(en).not.toContain('live map')
    // No name, no dangling comma.
    expect(startGreetingText(true).startsWith('👋 Привет!')).toBe(true)
    expect(startGreetingText(false).startsWith('👋 Hi!')).toBe(true)
  })

  /*
   * THE SENTENCE FOLLOWS THE SAME RULE AS THE BUTTON. A person who is not
   * offered the rouble cashier must not be told in words that roubles are an
   * option -- the text is the promise they remember, and the keyboard is only
   * where they act on it.
   */
  it('names roubles only to somebody who is offered them', () => {
    expect(startGreetingText(true, undefined, { rubles: false })).not.toContain(
      'рублями'
    )
    expect(startGreetingText(false, undefined, { rubles: false })).not.toMatch(
      /roubles|rubles/i
    )
    expect(startGreetingText(true, undefined, { rubles: true })).toContain(
      'рублями'
    )
  })

  it('escapes a hostile first name, because the text is HTML', () => {
    expect(startGreetingText(true, '<b>x</b>')).not.toContain('<b>x</b>')
    expect(startGreetingText(true, '<b>x</b>')).toContain(
      '&lt;b&gt;x&lt;/b&gt;'
    )
  })

  it('keeps the honesty rules and never hard-codes a price', () => {
    const both = startGreetingText(true) + startGreetingText(false)
    expect(both).not.toMatch(
      new RegExp(
        'первый в|первая|единственн|лучший|the first|the only|the best',
        'i'
      )
    )
    // The club price lives on the server (club-membership.ts); a number here
    // would drift the day it changes there.
    expect(both).not.toMatch(/\d\s?\d{3}\s?⭐|10\s?000|30%/)
    expect(both).not.toMatch(new RegExp('\\$\\d|/month|/месяц|в месяц'))
    expect(startGreetingPrompt(true)).toContain('кого')
    expect(startGreetingPrompt(false)).toContain('whom')
  })
})

describe('the greeting keyboard', () => {
  it('offers what, whom, and how to pay -- and every callback is a known action', () => {
    const kb = startGreetingKeyboard(true, { app: true, rubles: true })
    const buttons = flat(kb)
    expect(buttons.some(b => /Hive|Улей/.test(b.text))).toBe(false)
    const callbacks = buttons
      .map(b => b.callback_data)
      .filter((c): c is string => !!c)
    /*
     * Every press lands: the id after the prefix is a registered action -- or
     * it is the club card, which is not an agent action (the agent must never
     * be able to put a club button on an answer nobody asked for) and is
     * registered at bot level by registerClubButtons.
     */
    for (const c of callbacks.filter(c => c !== CLUB_CARD)) {
      expect(c.startsWith(ACTION_PREFIX), c).toBe(true)
      expect(isKnownAction(c.slice(ACTION_PREFIX.length)), c).toBe(true)
    }
    expect(read('src/navigation/helpers/clubCard.ts')).toContain(
      'bot.action(CLUB_CARD'
    )
    expect(read('src/navigation/registerCommands.ts')).toContain(
      'registerClubButtons(bot)'
    )
    expect(callbacks).toEqual([
      `${ACTION_PREFIX}human`,
      CLUB_CARD,
      `${ACTION_PREFIX}topup`,
      `${ACTION_PREFIX}pay_rub`,
      `${ACTION_PREFIX}pay_crypto`,
      `${ACTION_PREFIX}balance`,
      `${ACTION_PREFIX}can`,
    ])
    /*
     * WHAT and WHOM through the signed launch: agent, club, profile --
     * and `pair`, the way in from another device, added 2026-09-18.
     *
     * It was missing for as long as the greeting existed: /app carried it, and
     * a command in the Telegram menu is a hint for somebody already looking,
     * not a door. The journal showed 44 sign-ins inside Telegram and not one
     * pairing code minted in 4.2 days, with no refusals -- nobody reached the
     * screen.
     *
     * The list stays exact on purpose: every value here must be one the mini
     * app maps to a route, because an unknown start parameter is NOT an error
     * there -- it falls through to the feed.
     */
    const params = buttons
      .map(b => b.web_app?.url)
      .filter((u): u is string => !!u)
      .filter(u => new URL(u).searchParams.has('tgWebAppStartParam'))
      .map(u => new URL(u).searchParams.get('tgWebAppStartParam'))
    expect(params).toEqual([
      'chat',
      /*
       * `browser` joined on 2026-09-21, under the agent, because that is the
       * pair: the agent works in the browser while the person watches. Until
       * then the bot said nothing about it at all -- grep across src/ found
       * nothing -- and the only way in was to know the tab existed.
       */
      'browser',
      /*
       * `club` left on 2026-09-22: it opened the profile's welcome road, where
       * the price came two presses later. The club card now opens in the chat
       * (CLUB_CARD above).
       */
      'profile',
      'pair',
    ])
    /*
     * The two new work screens are direct paths, not start params. They must
     * be exactly the roster ids, and the DSH label carries the short form the
     * owner uses.
     */
    expect(
      buttons
        .filter(b => b.web_app && new URL(b.web_app.url).pathname !== '/')
        .map(b => [b.text, new URL(b.web_app!.url).pathname])
    ).toEqual([
      ['Hermes', '/agents/hermes/work'],
      ['DeepSeek Harness (DSH)', '/agents/deepseek-harness/work'],
    ])
  })

  it('drops rubles where the bot hides them, and web_app buttons outside a private chat', () => {
    const noRub = flat(
      startGreetingKeyboard(true, { app: true, rubles: false })
    )
    expect(noRub.map(b => b.callback_data)).not.toContain(
      `${ACTION_PREFIX}pay_rub`
    )
    expect(noRub.map(b => b.callback_data)).toContain(
      `${ACTION_PREFIX}pay_crypto`
    )
    const group = flat(
      startGreetingKeyboard(false, { app: false, rubles: true })
    )
    expect(group.some(b => b.web_app)).toBe(false)
    expect(group.map(b => b.callback_data)).toContain(`${ACTION_PREFIX}human`)
  })

  it('every start_param it sends is a route the mini app knows', () => {
    const provider = read(
      'apps/vibee-editor/player/src/components/Telegram/TelegramProvider.tsx'
    )
    const routes = [
      ...provider.matchAll(/^\s{2}([a-z_]+):\s*'\/[^']*',?\s*$/gm),
    ].map(m => m[1])
    for (const p of ['chat', 'profile']) {
      expect(
        routes,
        `start_param "${p}" is not mapped by the mini app`
      ).toContain(p)
    }
  })

  it('has a label on every button, short enough for a phone', () => {
    for (const isRu of [true, false]) {
      for (const b of flat(
        startGreetingKeyboard(isRu, { app: true, rubles: true })
      )) {
        expect(b.text.length, b.text).toBeGreaterThan(2)
        expect(b.text.length, b.text).toBeLessThanOrEqual(30)
      }
    }
  })
})

describe('the payment doors behind the buttons', () => {
  const commands = read('src/navigation/registerCommands.ts')

  it('top-up opens the chooser with every method, not Stars alone', () => {
    const topup = commands.slice(
      commands.indexOf('bot.action(`${ACTION_PREFIX}topup`'),
      commands.indexOf('bot.action(`${ACTION_PREFIX}pay_rub`')
    )
    expect(topup).toContain('ModeEnum.PaymentScene')
    expect(topup).not.toContain('ModeEnum.StarPaymentScene')
  })

  it('rubles go to the ruble scene where allowed, and to the chooser where not', () => {
    const rub = commands.slice(
      commands.indexOf('bot.action(`${ACTION_PREFIX}pay_rub`'),
      commands.indexOf('bot.action(`${ACTION_PREFIX}pay_crypto`')
    )
    expect(rub).toContain('shouldShowRubles(ctx)')
    expect(rub).toContain('ModeEnum.RublePaymentScene')
    expect(rub).toContain('ModeEnum.PaymentScene')
  })

  it('crypto enters the payment scene on its crypto menu, and Back does not loop', () => {
    const crypto = commands.slice(
      commands.indexOf('bot.action(`${ACTION_PREFIX}pay_crypto`'),
      commands.indexOf('bot.action(`${ACTION_PREFIX}balance`')
    )
    expect(crypto).toContain('ModeEnum.PaymentScene, { crypto: true }')
    const scene = read('src/scenes/paymentScene/index.ts')
    expect(scene).toContain('export async function showCryptoMenu')
    expect(scene).toMatch(
      /state as \{ crypto\?: boolean \}[^\n]*\)\?\.crypto\)/
    )
    // crypto_back must enter with an empty state; reenter() would keep
    // { crypto: true } and show the same menu again.
    const back = sliceFrom(scene, "paymentScene.action('crypto_back'")
    expect(back).toContain('ctx.scene.enter(ModeEnum.PaymentScene, {})')
    expect(back.slice(0, back.indexOf('})\n'))).not.toContain(
      'ctx.scene.reenter()'
    )
  })

  it('/start for an existing person shows the greeting', () => {
    expect(commands).toContain('await showStartGreeting(ctx)')
  })
})

describe('the person behind the "talk to a person" button', () => {
  it('is t27_dev by default, everywhere the bot names a person', () => {
    expect(SUPPORT_HANDLE).toBe('t27_dev')
    expect(supportMention()).toBe('@t27_dev')
    expect(supportMention('@x')).toBe('@x')
    const files = [
      'src/navigation/registerCommands.ts',
      'src/commands/handleTechSupport/index.ts',
      'src/scenes/techSupportScene/index.ts',
      'src/scenes/getRuBillWizard/index.ts',
      'src/scenes/emailWizard/index.ts',
      'src/api_server/index.ts',
    ]
    for (const f of files) {
      const src = read(f)
      expect(src, f).not.toMatch(/['"@]neuro_sage\b/)
      expect(src, f).toMatch(/SUPPORT_HANDLE|supportMention/)
    }
  })
})
