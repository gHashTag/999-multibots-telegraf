/**
 * THE MAIN MINI APP IS SWITCHED ON IN @BotFather, FROM THE OWNER'S ACCOUNT,
 * BY A DRIVER THAT STOPS ON SURPRISE.
 *
 * Owner, 2026-09-22: every link to our app must open inside Telegram --
 * "yes, configure it through my account". t.me/<bot>?startapp= needs the
 * bot's Main Mini App, which only @BotFather can switch on, behind inline
 * buttons. src/agent/botfather-main-app.ts walks that path with the render's
 * own client; here BotFather is a script, and nothing reaches Telegram.
 *
 * Every id and token below is invented (9000000xx), and so is every bot.
 */
import {
  describe,
  it,
  expect,
  vi,
  beforeAll,
  beforeEach,
  afterEach,
} from 'vitest'

const OWNER = '900000001'
const STRANGER = '900000042'
process.env.OWNER_TELEGRAM_ID = OWNER
delete process.env.TELEGRAM_SESSION_STRING

const TOKEN_A = '900000101:test-alpha' // secret-guard-ok: invented for this test
const TOKEN_B = '900000102:test-beta' // secret-guard-ok: invented for this test
const BOT = 'neuro_test_bot'
const APP = 'https://app.t27.ai'
/** What is sent: the address exactly as it was validated, normalised. */
const APP_HREF = 'https://app.t27.ai/'

const ENV_PREFIXES = [
  /^BOT_TOKEN_\d+$/,
  /^TELEGRAM_BOT_TOKEN$/,
  /^TOKENS_PAYMENT_BOT_TOKEN$/,
]
const API_VARS = [
  'TELEGRAM_API_ROOT',
  'TELEGRAM_API_FILES_ROOT',
  'BOT_API_LOCAL_BOTS',
]

function clearEnv() {
  for (const k of Object.keys(process.env)) {
    if (ENV_PREFIXES.some(r => r.test(k))) delete process.env[k]
  }
  for (const k of API_VARS) delete process.env[k]
}

/* ───────────────────────────── the Bot API, faked ───────────────────────────── */

interface BotState {
  username: string
  hasMainWebApp: boolean
  menuUrl: string | null
}

function botApi(bots: Record<string, BotState>) {
  const urls: string[] = []
  const fetchImpl = vi.fn(async (url: string) => {
    urls.push(String(url))
    const m = /\/bot([^/]+)\/(getMe|getChatMenuButton)$/.exec(String(url))
    const bot = m ? bots[m[1]] : undefined
    if (!m || !bot) throw new Error('network')
    const body =
      m[2] === 'getMe'
        ? {
            ok: true,
            result: {
              username: bot.username,
              has_main_web_app: bot.hasMainWebApp,
            },
          }
        : bot.menuUrl
          ? {
              ok: true,
              result: {
                type: 'web_app',
                text: 'Open app',
                web_app: { url: bot.menuUrl },
              },
            }
          : { ok: true, result: { type: 'commands' } }
    return { json: async () => body }
  })
  return {
    fetchImpl: fetchImpl as unknown as typeof fetch,
    urls,
    spy: fetchImpl,
  }
}

/* ────────────────────────────── BotFather, faked ────────────────────────────── */

interface Msg {
  id: number
  text: string
  editDate?: number
  buttons: Array<{ text: string; data?: Uint8Array }>
}
interface Screen {
  text: string
  buttons: string[]
}

class FakeBotFather {
  noData: string[] = []
  msgs: Msg[] = []
  sent: string[] = []
  pressed: string[] = []
  private nextId = 500
  constructor(
    private onText: (text: string, fb: FakeBotFather) => void,
    private onPress: (label: string, fb: FakeBotFather) => void
  ) {}
  private toMsg(id: number, s: Screen, editDate?: number): Msg {
    return {
      id,
      text: s.text,
      ...(editDate ? { editDate } : {}),
      buttons: s.buttons.map(text =>
        this.noData.includes(text)
          ? { text }
          : { text, data: Buffer.from('cb:' + text) }
      ),
    }
  }
  post(s: Screen) {
    this.msgs.push(this.toMsg(this.nextId++, s))
  }
  edit(s: Screen) {
    const last = this.msgs[this.msgs.length - 1]
    this.msgs[this.msgs.length - 1] = this.toMsg(
      last.id,
      s,
      (last.editDate ?? 1000) + 1
    )
  }
  async send(text: string) {
    this.sent.push(text)
    this.onText(text, this)
  }
  async latest() {
    const m = this.msgs[this.msgs.length - 1]
    return m ? { ...m, buttons: m.buttons.map(b => ({ ...b })) } : null
  }
  async press(id: number, data: Uint8Array) {
    const label = Buffer.from(data).toString().slice(3)
    if (id !== this.msgs[this.msgs.length - 1]?.id)
      throw new Error('pressed a stale message')
    this.pressed.push(label)
    this.onPress(label, this)
  }
}

interface Script {
  pages?: string[][]
  botButtons?: string[]
  settingsButtons?: string[]
  miniAppButtons?: string[]
  configureLabel?: string
  enableLabel?: string
  askText?: string
  /** The texts of the bot, Bot Settings and Mini App screens. */
  botText?: string
  settingsText?: string
  miniAppText?: string
  /** Ask for the URL only after this many ms, with the menu edited first. */
  askLater?: number
  /** Labels that arrive as url / web-view buttons: no callback data. */
  noData?: string[]
  replyText?: string
  onUrl?: () => void
}

const botScreen = (buttons?: string[], text?: string): Screen => ({
  text:
    text ??
    `Here it is: Neuro Test @${BOT}.\nWhat do you want to do with the bot?`,
  buttons: buttons ?? [
    'API Token',
    'Edit Bot',
    'Bot Settings',
    'Payments',
    'Transfer Ownership',
    'Delete Bot',
    '« Back to Bots List',
  ],
})

/** BotFather as measured by hand: menus are EDITED in place, questions are new. */
function botFather(s: Script = {}) {
  const pages = s.pages ?? [['@other_test_bot', `@${BOT}`]]
  const configure = s.configureLabel ?? 'Configure Mini App'
  const enable = s.enableLabel ?? 'Enable Mini App'
  let page = 0
  const list = (i: number): Screen => ({
    text: 'Choose a bot from the list below:',
    buttons: [...pages[i], ...(i < pages.length - 1 ? ['»'] : [])],
  })
  const ask: Screen = {
    text: s.askText ?? `OK. Send me the URL of the Main Mini App for @${BOT}.`,
    buttons: [],
  }
  const fb = new FakeBotFather(
    (text, fb) => {
      if (text === '/mybots') {
        page = 0
        fb.post(list(0))
        return
      }
      if (text.startsWith('https://')) {
        fb.post({
          text: s.replyText ?? `Success! Main Mini App enabled for @${BOT}.`,
          buttons: [],
        })
        s.onUrl?.()
        return
      }
      fb.post({ text: 'Unrecognized command. Say what?', buttons: [] })
    },
    (label, fb) => {
      if (label === '»') {
        page += 1
        fb.edit(list(page))
      } else if (label === `@${BOT}` || label.startsWith('@')) {
        fb.edit(botScreen(s.botButtons, s.botText))
      } else if (label === 'Bot Settings') {
        fb.edit({
          text: s.settingsText ?? `Settings for @${BOT}.`,
          buttons: s.settingsButtons ?? [
            'Inline Mode',
            'Allow Groups?',
            'Group Privacy',
            'Menu Button',
            configure,
            '« Back to Bot',
          ],
        })
      } else if (label === configure) {
        fb.edit({
          text: s.miniAppText ?? `Main Mini App is disabled for @${BOT}.`,
          buttons: s.miniAppButtons ?? [enable, '« Back'],
        })
      } else if (label === enable) {
        if (s.askLater) {
          fb.edit({ text: `Main Mini App for @${BOT}.`, buttons: [] })
          setTimeout(() => fb.post(ask), s.askLater)
        } else {
          fb.post(ask)
        }
      }
    }
  )
  fb.noData = s.noData ?? []
  return fb
}

/* ─────────────────────────────────── setup ─────────────────────────────────── */

type Mod = typeof import('./src/agent/botfather-main-app')
let mod: Mod
let state: Record<string, BotState>
let api: ReturnType<typeof botApi>
let lines: string[]

const owner = {
  telegramId: OWNER,
  pool: { query: async () => ({ rows: [] }) },
} as never
const stranger = {
  telegramId: STRANGER,
  pool: { query: async () => ({ rows: [] }) },
} as never

/* ─────────────────── tg_sessions, as the render really reads it ────────────── */

/** An account whose holder connected it in the app; and one who never did. */
const CONNECTED = '900000002'
const UNCONNECTED = '900000003'
/** Not token-shaped and not real: only its absence from the log is asserted. */
const SESSION = 'invented-session-of-a-connected-account'

/**
 * A pool that answers the ONE read the gate makes -- the same SQL tg-connect
 * runs -- so the test exercises `isSeller` itself instead of a stand-in that
 * would decide the answer for it.
 */
function sessionsPool(connected: string[]) {
  const asked: Array<{ sql: string; id: string }> = []
  return {
    asked,
    pool: {
      query: async (sql: string, params?: unknown[]) => {
        const id = String(params?.[0] ?? '')
        asked.push({ sql, id })
        return /SELECT session FROM tg_sessions/.test(sql) &&
          connected.includes(id)
          ? { rows: [{ session: SESSION }] }
          : { rows: [] }
      },
    },
  }
}

beforeEach(async () => {
  vi.resetModules()
  clearEnv()
  process.env.BOT_TOKEN_1 = TOKEN_A
  process.env.BOT_TOKEN_2 = TOKEN_B
  state = {
    [TOKEN_A]: {
      username: 'Neuro_Test_Bot',
      hasMainWebApp: false,
      menuUrl: APP,
    },
    [TOKEN_B]: {
      username: 'other_test_bot',
      hasMainWebApp: false,
      menuUrl: APP,
    },
  }
  api = botApi(state)
  lines = []
  mod = await import('./src/agent/botfather-main-app')
  ;(await import('./src/agent/bot-farm')).forgetFarmForTests()
})
afterEach(() => {
  clearEnv()
  vi.unstubAllGlobals()
  clockHeld = false
  vi.useRealTimers()
})

/*
 * WARM THE TOOL REGISTRY ONCE.
 *
 * Three tests read './src/agent/tools' (the whole agent tool registry) and one
 * drives the real adapter over 'telegram'. Their cold transform measured
 * 1.4-6.8 s on a loaded machine, paid by whichever test came first. Paying it
 * here, under its own budget, keeps that cost out of every test's limit; the
 * per-test vi.resetModules re-evaluates the modules but reuses the transform.
 */
beforeAll(async () => {
  await Promise.all([import('./src/agent/tools'), import('telegram')])
}, 180_000)

/*
 * THE DRIVER RUNS ON A VIRTUAL CLOCK.
 *
 * Every step of the driver has a 150 ms budget (stepTimeoutMs) and polls
 * every 2 ms, and the hang tests assert the run stops within 2 s. On real
 * timers that is a wall-clock race: under the pre-push gate's parallel load
 * a happy-path step can simply be descheduled for longer than 150 ms and
 * read as BotFather never answering. Every dependency of the driver is
 * injected (fetchImpl, openChat, the fake BotFather, the pool), so nothing in
 * its path needs real time: setTimeout and Date are faked for the run, and
 * `settle` moves the fake clock one millisecond at a time, flushing all real
 * pending work (setImmediate stays real) before each tick. The step budgets
 * and the 2 s bound are then exact, whatever the machine is doing.
 */
let clockHeld = false

function useVirtualClock() {
  if (!vi.isFakeTimers())
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
}

/** Far beyond any run here (8 steps x 150 ms); a stuck run is not spun forever. */
const SETTLE_LIMIT_MS = 60_000

function settle<T>(p: Promise<T>): Promise<T> {
  let done = false
  p.then(
    () => (done = true),
    () => (done = true)
  )
  const tick = async () => {
    for (let ms = 0; !done && ms < SETTLE_LIMIT_MS; ) {
      await new Promise(r => setImmediate(r))
      if (done || !vi.isFakeTimers()) return
      if (clockHeld) continue
      await vi.advanceTimersByTimeAsync(1)
      ms += 1
    }
  }
  return tick().then(() => p)
}

function run(
  fb: FakeBotFather | null,
  args: Record<string, unknown> = { bot: `@${BOT}` },
  ctx = owner
) {
  const opened: string[] = []
  /** The telegram id of every context a chat was opened for, in order. */
  const actors: string[] = []
  useVirtualClock()
  return {
    opened,
    actors,
    result: settle(
      mod.configureMainMiniApp(args, ctx, {
        fetchImpl: api.fetchImpl,
        openChat: async (c, fn) => {
          opened.push('chat')
          actors.push(String((c as { telegramId?: unknown })?.telegramId ?? ''))
          if (!fb) throw new Error('no chat in this test')
          try {
            return await fn(fb)
          } finally {
            // withClient hangs the client up here; a run that never returns
            // would leave a live MTProto client behind.
            opened.push('closed')
          }
        },
        stepTimeoutMs: 150,
        pollMs: 2,
        log: l => lines.push(l),
      })
    ),
  }
}

const flip = () => {
  state[TOKEN_A].hasMainWebApp = true
}

/* ─────────────────────────────────── tests ─────────────────────────────────── */

describe('the happy path, with BotFather editing its menus in place', () => {
  it('presses exactly the path, sends /mybots and the URL, and proves it with getMe', async () => {
    const fb = botFather({ onUrl: flip })
    const r = await run(fb).result
    expect(r.status).toBe('enabled')
    expect(r.has_main_web_app).toBe(true)
    expect(fb.sent).toEqual(['/mybots', APP_HREF])
    expect(fb.pressed).toEqual([
      `@${BOT}`,
      'Bot Settings',
      'Configure Mini App',
      'Enable Mini App',
    ])
    // Four screens, one message: the list was edited three times.
    expect(fb.msgs.map(m => m.id)).toEqual([500, 501, 502])
    expect(fb.msgs[0].editDate).toBe(1003)
    expect(r.transcript).toHaveLength(6)
    expect(r.transcript![2]).toContain('Settings for')
    expect(r.steps!.map(s => `${s.step}:${s.ok}`)).toEqual([
      'open:true',
      'pick_bot:true',
      'bot_settings:true',
      'configure_mini_app:true',
      'enable_mini_app:true',
      'send_url:true',
      'confirm:true',
      'verify:true',
    ])
    expect(r.url_source).toBe('menu_button')
  })

  it('logs one line per step, naming the bot and never a token', async () => {
    await run(botFather({ onUrl: flip })).result
    expect(lines).toHaveLength(8)
    for (const l of lines) {
      expect(l).toMatch(
        new RegExp(`^\\[botfather-main-app\\] @${BOT} \\w+ (ok|stop)`)
      )
      expect(l).not.toContain('test-alpha')
      expect(l).not.toContain('900000101')
    }
  })

  it('waits for the question when BotFather edits the menu before asking for the URL', async () => {
    const fb = botFather({ askLater: 30, onUrl: flip })
    const r = await run(fb).result
    expect(r.status).toBe('enabled')
    expect(fb.sent).toEqual(['/mybots', APP_HREF])
  })

  it('turns the /mybots page when the bot is on the second one', async () => {
    const fb = botFather({
      pages: [
        ['@first_test_bot', '@second_test_bot'],
        ['@other_test_bot', `@${BOT}`],
      ],
      onUrl: flip,
    })
    const r = await run(fb).result
    expect(r.status).toBe('enabled')
    expect(fb.pressed.slice(0, 2)).toEqual(['»', `@${BOT}`])
  })

  it('a renamed label within the accepted set is still pressed', async () => {
    const fb = botFather({
      configureLabel: '📱 Mini App',
      enableLabel: 'Turn on',
      onUrl: flip,
    })
    const r = await run(fb).result
    expect(r.status).toBe('enabled')
    expect(fb.pressed).toEqual([
      `@${BOT}`,
      'Bot Settings',
      '📱 Mini App',
      'Turn on',
    ])
  })

  it('an explicit url on our host wins over the menu button', async () => {
    const fb = botFather({ onUrl: flip })
    const r = await run(fb, {
      bot: `@${BOT}`,
      url:
        process.env.VIBEE_EDITOR_URL ||
        /* TODO: VIBEE_EDITOR_URL set on VPS */ 'https://vibee-editor-production.up.railway.app',
    }).result
    expect(r.url_source).toBe('argument')
    expect(fb.sent[1]).toBe('https://vibee-editor-production.up.railway.app/')
  })
})

describe('it stops on surprise, and says where', () => {
  it('a missing button: no Mini App entry on Bot Settings -- stops, the URL is never sent', async () => {
    const fb = botFather({
      settingsButtons: ['Inline Mode', 'Menu Button', '« Back to Bot'],
    })
    const r = await run(fb).result
    expect(r.status).toBe('stopped')
    expect(r.stopped_at).toBe('configure_mini_app')
    expect(fb.sent).toEqual(['/mybots'])
    expect(fb.pressed).toEqual([`@${BOT}`, 'Bot Settings'])
    expect(r.url_sent).toBe(false)
    expect(r.last_buttons).toEqual([
      'Inline Mode',
      'Menu Button',
      '« Back to Bot',
    ])
    expect(r.transcript!.join('\n')).toContain(`Settings for @${BOT}`)
    expect(lines.at(-2)).toContain('configure_mini_app stop')
  })

  it('a label renamed OUTSIDE the accepted set is a missing button, not a guess', async () => {
    const fb = botFather({ configureLabel: 'Web App Setup' })
    const r = await run(fb).result
    expect(r.status).toBe('stopped')
    expect(r.stopped_at).toBe('configure_mini_app')
    expect(fb.pressed).not.toContain('Web App Setup')
  })

  it('a similar bot name is not the bot: exact match only', async () => {
    const fb = botFather({
      pages: [[`@my_${BOT}`, `@${BOT}`, `@${BOT.replace('_bot', 's_bot')}`]],
      onUrl: flip,
    })
    const r = await run(fb).result
    expect(r.status).toBe('enabled')
    expect(fb.pressed[0]).toBe(`@${BOT}`)
  })

  it('two buttons that both read like the step stop the run', async () => {
    const fb = botFather({
      settingsButtons: [
        'Configure Mini App',
        'Configure Mini App',
        '« Back to Bot',
      ],
    })
    const r = await run(fb).result
    expect(r.status).toBe('stopped')
    expect(r.stopped_at).toBe('configure_mini_app')
    expect(fb.sent).toEqual(['/mybots'])
  })

  it('a url or web-view button is never pressed: stops, says why', async () => {
    const fb = botFather({ noData: ['Configure Mini App'] })
    const r = await run(fb).result
    expect(r.status).toBe('stopped')
    expect(r.stopped_at).toBe('configure_mini_app')
    expect(r.reason).toContain('cannot be pressed')
    expect(fb.pressed).toEqual([`@${BOT}`, 'Bot Settings'])
  })

  it('turns at most MAX_PAGES pages of /mybots, then stops', async () => {
    const pages = Array.from({ length: 8 }, (_, i) => [`@page${i}_test_bot`])
    const fb = botFather({ pages })
    const r = await run(fb).result
    expect(r.status).toBe('stopped')
    expect(r.stopped_at).toBe('pick_bot')
    expect(fb.pressed.filter(p => p === '»')).toHaveLength(mod.MAX_PAGES - 1)
  })

  it('a bot /mybots does not list stops at open', async () => {
    const fb = botFather({ pages: [['@other_test_bot']] })
    const r = await run(fb).result
    expect(r.status).toBe('stopped')
    expect(r.stopped_at).toBe('open')
    expect(fb.pressed).toEqual([])
  })

  it('BotFather asking something other than the URL: the URL is not sent', async () => {
    const fb = botFather({
      askText: 'Choose the launch mode for the Main Mini App.',
    })
    const r = await run(fb).result
    expect(r.status).toBe('stopped')
    expect(r.stopped_at).toBe('send_url')
    expect(fb.sent).toEqual(['/mybots'])
  })

  it('a refusal after the URL stops at confirm even if it also says "updated"', async () => {
    const fb = botFather({
      replyText: 'Sorry, this URL is invalid. Main Mini App was not updated.',
    })
    const r = await run(fb).result
    expect(r.status).toBe('stopped')
    expect(r.stopped_at).toBe('confirm')
    expect(r.url_sent).toBe(true)
    expect(r.has_main_web_app).toBe(false)
  })

  it('BotFather says success but getMe does not: unverified, not enabled', async () => {
    const r = await run(botFather()).result
    expect(r.status).toBe('unverified')
    expect(r.has_main_web_app).toBe(false)
  })

  it('a token BotFather prints never leaves in the transcript', async () => {
    const leaked = '900000555:' + 'A'.repeat(35) // secret-guard-ok: invented, token-shaped on purpose
    const fb = botFather({ botButtons: ['Menu Button', '« Back to Bots List'] })
    fb.edit = function (s: Screen) {
      FakeBotFather.prototype.edit.call(this, {
        ...s,
        text: s.text + `\nUse this token: ${leaked}`,
      })
    }
    const r = await run(fb).result
    expect(r.status).toBe('stopped')
    expect(JSON.stringify(r)).not.toContain(leaked)
    expect(r.transcript!.join('\n')).toContain('<redacted>')
  })
})

describe('every screen after the bot is picked is about that bot', () => {
  const SIDE = '@private_side_bot'

  it('the owner switches bots on another device mid-run: stops, the URL goes nowhere', async () => {
    // The reported case: after @neuro_test_bot was pressed, the next
    // screens were about another bot and the old driver sent it our URL.
    const fb = botFather({
      settingsText: `Settings for ${SIDE}.`,
      askText: `OK. Send me the URL of the Main Mini App for ${SIDE}.`,
      onUrl: flip,
    })
    const r = await run(fb).result
    expect(r.status).toBe('stopped')
    expect(r.stopped_at).toBe('bot_settings')
    expect(r.reason).toContain(SIDE)
    expect(r.url_sent).toBe(false)
    expect(fb.sent).toEqual(['/mybots'])
    expect(fb.pressed).toEqual([`@${BOT}`, 'Bot Settings'])
  })

  it('the bot screen itself names another bot: stops at pick_bot', async () => {
    const fb = botFather({ botText: `Here it is: Side ${SIDE}.` })
    const r = await run(fb).result
    expect(r.stopped_at).toBe('pick_bot')
    expect(fb.pressed).toEqual([`@${BOT}`])
  })

  it('the Mini App screen names another bot: stops, nothing is sent', async () => {
    const fb = botFather({
      miniAppText: `Main Mini App is disabled for ${SIDE}.`,
    })
    const r = await run(fb).result
    expect(r.stopped_at).toBe('configure_mini_app')
    expect(fb.sent).toEqual(['/mybots'])
  })

  it('a screen that looks already on but names another bot is a stop, not already_on', async () => {
    const fb = botFather({
      miniAppText: `Main Mini App is enabled for ${SIDE}.`,
      miniAppButtons: ['Edit Mini App URL', 'Disable Mini App', '« Back'],
    })
    const r = await run(fb).result
    expect(r.status).toBe('stopped')
    expect(r.stopped_at).toBe('configure_mini_app')
  })

  it('only the question names another bot: the URL is not sent', async () => {
    const fb = botFather({
      askText: `OK. Send me the URL of the Main Mini App for ${SIDE}.`,
    })
    const r = await run(fb).result
    expect(r.status).toBe('stopped')
    expect(r.stopped_at).toBe('send_url')
    expect(r.reason).toContain(SIDE)
    expect(fb.sent).toEqual(['/mybots'])
  })

  it('neither the Mini App screen nor the question names the bot: the URL is not sent', async () => {
    const fb = botFather({
      miniAppText: 'Main Mini App is disabled.',
      askText: 'OK. Send me the URL of the Main Mini App.',
    })
    const r = await run(fb).result
    expect(r.status).toBe('stopped')
    expect(r.stopped_at).toBe('send_url')
    expect(r.url_sent).toBe(false)
    expect(fb.sent).toEqual(['/mybots'])
  })

  it('named on the question alone, or on the Mini App screen alone, is enough', async () => {
    const onAsk = botFather({
      miniAppText: 'Main Mini App is disabled.',
      onUrl: flip,
    })
    expect((await run(onAsk).result).status).toBe('enabled')
    state[TOKEN_A].hasMainWebApp = false
    const onScreen = botFather({
      askText: 'OK. Send me the URL of the Main Mini App.',
      onUrl: flip,
    })
    expect((await run(onScreen).result).status).toBe('enabled')
  })

  it('the bot named in another case is still the bot', async () => {
    const fb = botFather({
      settingsText: `Settings for @${BOT.toUpperCase()}.`,
      miniAppText: 'Main Mini App is disabled.',
      askText: `Send me the URL for @${BOT.toUpperCase()}.`,
      onUrl: flip,
    })
    expect((await run(fb).result).status).toBe('enabled')
  })

  it('the reply after the URL names another bot: stops at confirm', async () => {
    const fb = botFather({
      replyText: `Success! Main Mini App enabled for ${SIDE}.`,
      onUrl: flip,
    })
    const r = await run(fb).result
    expect(r.status).toBe('stopped')
    expect(r.stopped_at).toBe('confirm')
    expect(r.url_sent).toBe(true)
  })

  it('accounts that are not bots do not stop the run', async () => {
    const fb = botFather({
      settingsText: `Settings for @${BOT}. Questions: @BotFather, @BotSupport.`,
      onUrl: flip,
    })
    expect((await run(fb).result).status).toBe('enabled')
  })

  it('names are read as bots only when they end in "bot", in any case', () => {
    expect(
      mod.botsNamedIn(
        'Settings for @Neuro_Test_Bot. Ask @BotFather or @side_BOT, @x.'
      )
    ).toEqual(['neuro_test_bot', 'side_bot'])
    expect(mod.otherBotIn(`Settings for @${BOT}.`, `@${BOT}`)).toBeNull()
    expect(mod.otherBotIn(`For @${BOT.toUpperCase()} and ${SIDE}.`, BOT)).toBe(
      SIDE
    )
  })
})

describe('already on', () => {
  it('getMe says so: nothing is opened, nothing is sent', async () => {
    state[TOKEN_A].hasMainWebApp = true
    const fb = botFather()
    const { result, opened } = run(fb)
    const r = await result
    expect(r.status).toBe('already_on')
    expect(opened).toEqual([])
    expect(fb.sent).toEqual([])
  })

  it('BotFather shows the switch already on: returns already_on, the URL is not sent', async () => {
    const fb = botFather({
      miniAppButtons: ['Edit Mini App URL', 'Disable Mini App', '« Back'],
    })
    const r = await run(fb).result
    expect(r.status).toBe('already_on')
    expect(fb.sent).toEqual(['/mybots'])
    expect(fb.pressed).toEqual([
      `@${BOT}`,
      'Bot Settings',
      'Configure Mini App',
    ])
  })
})

describe('who, which bot, which address', () => {
  it('a caller who is not the platform owner is refused before anything is asked', async () => {
    const fb = botFather({ onUrl: flip })
    const { result, opened } = run(fb, { bot: `@${BOT}` }, stranger)
    await expect(result).rejects.toThrow('владельцу')
    expect(opened).toEqual([])
    expect(api.spy).not.toHaveBeenCalled()
    expect(fb.sent).toEqual([])
  })

  it('the registered tool refuses a stranger too, with no network at all', async () => {
    const net = vi.fn()
    vi.stubGlobal('fetch', net)
    const { TOOLS_BY_NAME } = await import('./src/agent/tools')
    const tool = TOOLS_BY_NAME.get('botfather_main_app')!
    await expect(
      tool.handler({ bot: `@${BOT}`, dry_run: true }, stranger)
    ).rejects.toThrow('владельцу')
    expect(net).not.toHaveBeenCalled()
  })

  it('a bot that is not in the farm is refused', async () => {
    const { result, opened } = run(botFather(), { bot: '@stranger_test_bot' })
    await expect(result).rejects.toThrow('не из фермы')
    expect(opened).toEqual([])
  })

  it('a menu button that points elsewhere is refused', async () => {
    state[TOKEN_A].menuUrl = 'https://example.com/app'
    const { result, opened } = run(botFather())
    await expect(result).rejects.toThrow('не наше приложение')
    expect(opened).toEqual([])
  })

  it('an explicit url off our host, or not https, is refused', async () => {
    await expect(
      run(botFather(), {
        bot: `@${BOT}`,
        url: 'https://app.t27.ai.example.com',
      }).result
    ).rejects.toThrow('не наше приложение')
    await expect(
      run(botFather(), { bot: `@${BOT}`, url: 'http://app.t27.ai' }).result
    ).rejects.toThrow(/https/)
  })

  it('whitespace or a control character inside the url is refused, not stripped', async () => {
    // new URL() silently drops \n and \t, so the check saw app.t27.ai
    // while BotFather would have been sent both lines.
    for (const url of [
      'https://app.t27.ai/\nhttps://evil.example',
      'https://app.t27.ai/\thttps://evil.example',
      'https://app.t27.ai/ https://evil.example',
      'https://app.t27.ai/\u0000x',
      'https://app.t27.ai/\u200bx',
    ]) {
      const fb = botFather({ onUrl: flip })
      const { result, opened } = run(fb, { bot: `@${BOT}`, url })
      await expect(result).rejects.toThrow('пробел')
      expect(opened).toEqual([])
      expect(fb.sent).toEqual([])
    }
  })

  it('a menu button url with a newline inside is refused too', async () => {
    state[TOKEN_A].menuUrl = 'https://app.t27.ai/\nhttps://evil.example'
    const { result, opened } = run(botFather())
    await expect(result).rejects.toThrow('пробел')
    expect(opened).toEqual([])
  })

  it('a port on our host is refused', async () => {
    const fb = botFather({ onUrl: flip })
    const { result, opened } = run(fb, {
      bot: `@${BOT}`,
      url: 'https://app.t27.ai:4444/',
    })
    await expect(result).rejects.toThrow('порт')
    expect(opened).toEqual([])
  })

  it('BotFather is sent the normalised address that was checked, not the raw string', async () => {
    const fb = botFather({ onUrl: flip })
    const r = await run(fb, {
      bot: `@${BOT}`,
      url: 'https://APP.t27.ai:443/app?from=bot',
    }).result
    expect(r.status).toBe('enabled')
    expect(fb.sent[1]).toBe('https://app.t27.ai/app?from=bot')
    expect(r.url).toBe('https://app.t27.ai/app?from=bot')
  })

  it('the driver, called directly with a bad url, sends nothing at all', async () => {
    const fb = botFather({ onUrl: flip })
    useVirtualClock()
    const d = await settle(
      mod.driveBotFather(
        fb,
        { username: BOT, url: 'https://app.t27.ai/\nhttps://evil.example' },
        { stepTimeoutMs: 150, pollMs: 2, log: () => {} }
      )
    )
    expect(d.outcome).toBe('stopped')
    expect(d.stoppedAt).toBe('send_url')
    expect(d.urlSent).toBe(false)
    expect(fb.sent).toEqual([])
  })

  it('the driver, called directly, sends the normalised form it checked', async () => {
    const fb = botFather({ onUrl: flip })
    useVirtualClock()
    const d = await settle(
      mod.driveBotFather(
        fb,
        { username: BOT, url: 'https://APP.t27.ai:443/app' },
        { stepTimeoutMs: 150, pollMs: 2, log: () => {} }
      )
    )
    expect(d.outcome).toBe('confirmed')
    expect(fb.sent).toEqual(['/mybots', 'https://app.t27.ai/app'])
  })

  it('no web_app menu button and no url: refused, not guessed', async () => {
    state[TOKEN_A].menuUrl = null
    await expect(run(botFather()).result).rejects.toThrow('передайте url')
  })

  it('dry_run returns the plan and opens nothing', async () => {
    const fb = botFather()
    const { result, opened } = run(fb, { bot: `@${BOT}`, dry_run: true })
    const r = await result
    expect(r.status).toBe('dry_run')
    expect(r.url).toBe(APP_HREF)
    expect(r.plan).toHaveLength(8)
    expect(r.plan!.join('\n')).toContain('Configure Mini App'.toLowerCase())
    expect(opened).toEqual([])
    expect(fb.sent).toEqual([])
  })

  it('a bot on our own Bot API server is asked there, never at api.telegram.org', async () => {
    process.env.TELEGRAM_API_ROOT = 'http://bot-api.test:8081'
    process.env.TELEGRAM_API_FILES_ROOT = 'http://bot-api.test:8082'
    process.env.BOT_API_LOCAL_BOTS = '900000101'
    await run(botFather(), { bot: `@${BOT}`, dry_run: true }).result
    const mine = api.urls.filter(u => u.includes(TOKEN_A))
    expect(mine.length).toBeGreaterThan(0)
    for (const u of mine)
      expect(u.startsWith('http://bot-api.test:8081/bot')).toBe(true)
    expect(mine.some(u => u.endsWith('/getChatMenuButton'))).toBe(true)
  })

  it('one run at a time: a second call during a run is refused', async () => {
    // The clock is held, so the first run cannot finish (or even time out)
    // while the second is asked: it is known to hold the lock once its chat is
    // open, a signal rather than a guess at how long 5 ms is.
    clockHeld = true
    const first = run(botFather({ askLater: 60, onUrl: flip }))
    for (let i = 0; i < 10_000 && !first.opened.includes('chat'); i++)
      await new Promise(r => setImmediate(r))
    expect(first.opened).toEqual(['chat'])
    const second = run(botFather())
    await expect(second.result).rejects.toThrow('уже настраивается')
    clockHeld = false
    expect((await first.result).status).toBe('enabled')
  })
})

describe('a BotFather call that never returns', () => {
  const never = () => new Promise<never>(() => {})

  /**
   * The run stops in bounded time, closes the chat, and frees the lock.
   * The bound is virtual time (see "THE DRIVER RUNS ON A VIRTUAL CLOCK"), so
   * these tests no longer carry their own short wall-clock limit: a run that
   * truly never stops is caught by the 2 s virtual bound or, at worst, by the
   * suite's default test timeout.
   */
  async function stopsAndReleases(fb: FakeBotFather) {
    useVirtualClock()
    const t0 = Date.now()
    const { result, opened } = run(fb)
    const r = await result
    // Virtual milliseconds: the bound is exact, not a race with the machine.
    expect(Date.now() - t0).toBeLessThan(2000)
    expect(r.status).toBe('stopped')
    expect(opened).toEqual(['chat', 'closed'])
    const next = await run(botFather({ onUrl: flip })).result
    expect(next.status).toBe('enabled')
    return r
  }

  it('reading BotFather hangs after the bot is pressed: stops at pick_bot', async () => {
    const fb = botFather()
    const read = fb.latest.bind(fb)
    fb.latest = () => (fb.pressed.length ? never() : read())
    const r = await stopsAndReleases(fb)
    expect(r.stopped_at).toBe('pick_bot')
    expect(r.url_sent).toBe(false)
  })

  it('the very first read hangs: stops at open, nothing is sent', async () => {
    const fb = botFather()
    fb.latest = never
    const r = await stopsAndReleases(fb)
    expect(r.stopped_at).toBe('open')
    expect(fb.sent).toEqual([])
  })

  it('sending /mybots hangs: stops at open', async () => {
    const fb = botFather()
    fb.send = never
    const r = await stopsAndReleases(fb)
    expect(r.stopped_at).toBe('open')
  })

  it('a press hangs and the screen never changes: stops at that step', async () => {
    const fb = botFather()
    fb.press = never
    const r = await stopsAndReleases(fb)
    expect(r.stopped_at).toBe('pick_bot')
    expect(r.reason).toContain('in time')
  })

  it('sending the URL hangs: stops at send_url and says it may have gone', async () => {
    const fb = botFather()
    const send = fb.send.bind(fb)
    fb.send = (text: string) =>
      text.startsWith('https://') ? never() : send(text)
    const r = await stopsAndReleases(fb)
    expect(r.stopped_at).toBe('send_url')
    expect(r.url_sent).toBe(true)
  })

  it('a completed run releases the lock: the next run goes ahead', async () => {
    // Enabled, unverified, stopped: each one frees the lock for the next.
    expect((await run(botFather({ onUrl: flip })).result).status).toBe(
      'enabled'
    )
    state[TOKEN_A].hasMainWebApp = false
    expect((await run(botFather()).result).status).toBe('unverified')
    const stopped = await run(
      botFather({ settingsButtons: ['Menu Button', '« Back to Bot'] })
    ).result
    expect(stopped.status).toBe('stopped')
    expect((await run(botFather()).result).status).toBe('unverified')
  })
})

/**
 * @BotFather shows a bot only to the account that CREATED it, so the nine
 * farm bots the platform owner did not create can be configured only through
 * their own account. `as` says whose session drives the dialogue; the two
 * halves of the gate -- that account connected itself, and the owner
 * authorises this run -- are checked before anything leaves for Telegram.
 */
describe('through the account that created the bot', () => {
  const ownerSeeing = (connected: string[]) => {
    const p = sessionsPool(connected)
    return { asked: p.asked, ctx: { telegramId: OWNER, pool: p.pool } as never }
  }
  const asArgs = (id = CONNECTED, extra: Record<string, unknown> = {}) => ({
    bot: `@${BOT}`,
    as: id,
    authorized_by_owner: true,
    ...extra,
  })

  it("drives BotFather through that account's session, not the owner's", async () => {
    const fb = botFather({ onUrl: flip })
    const { ctx } = ownerSeeing([CONNECTED])
    const { result, actors, opened } = run(fb, asArgs(), ctx)
    const r = await result
    expect(r.status).toBe('enabled')
    expect(r.acting_as).toBe(CONNECTED)
    // The chat was opened for the acting account and for nobody else.
    expect(actors).toEqual([CONNECTED])
    expect(opened).toEqual(['chat', 'closed'])
    expect(fb.sent).toEqual(['/mybots', APP_HREF])
  })

  it("without `as` the session stays the caller's own", async () => {
    const { result, actors } = run(botFather({ onUrl: flip }))
    const r = await result
    expect(r.status).toBe('enabled')
    expect(r.acting_as).toBeUndefined()
    expect(actors).toEqual([OWNER])
  })

  it('an account that never connected itself is refused, and nothing is asked', async () => {
    const fb = botFather({ onUrl: flip })
    const { ctx } = ownerSeeing([CONNECTED])
    const { result, opened } = run(fb, asArgs(UNCONNECTED), ctx)
    await expect(result).rejects.toThrow('не подключён')
    expect(opened).toEqual([])
    expect(api.spy).not.toHaveBeenCalled()
    expect(fb.sent).toEqual([])
  })

  it("without the owner's confirmation the `as` form is refused", async () => {
    const fb = botFather({ onUrl: flip })
    const { ctx, asked } = ownerSeeing([CONNECTED])
    const { result, opened } = run(
      fb,
      { bot: `@${BOT}`, as: CONNECTED },
      // A connected account and a real farm bot: only the confirmation is
      // missing, so nothing but the confirmation can be what refuses it.
      ctx
    )
    await expect(result).rejects.toThrow('authorized_by_owner')
    expect(opened).toEqual([])
    expect(api.spy).not.toHaveBeenCalled()
    expect(asked).toEqual([])
  })

  it('authorized_by_owner must be the boolean, not a word that looks like one', async () => {
    const { ctx } = ownerSeeing([CONNECTED])
    for (const value of ['true', 1, {}, null]) {
      const { result, opened } = run(
        botFather(),
        { bot: `@${BOT}`, as: CONNECTED, authorized_by_owner: value },
        ctx
      )
      await expect(result).rejects.toThrow('authorized_by_owner')
      expect(opened).toEqual([])
    }
  })

  it('a caller who is not the owner cannot reach another account at all', async () => {
    const p = sessionsPool([CONNECTED, STRANGER])
    const ctx = { telegramId: STRANGER, pool: p.pool } as never
    const fb = botFather({ onUrl: flip })
    const { result, opened } = run(fb, asArgs(), ctx)
    await expect(result).rejects.toThrow('владельцу')
    expect(opened).toEqual([])
    // Refused by WHO asks, before the acting account is even looked up.
    expect(p.asked).toEqual([])
    expect(api.spy).not.toHaveBeenCalled()
    expect(fb.sent).toEqual([])
  })

  it('`as` that is not a Telegram id is refused, not passed on', async () => {
    const { ctx } = ownerSeeing([CONNECTED])
    for (const bad of ['@somebody', '12', 'me', `${CONNECTED} OR 1=1`]) {
      const { result, opened } = run(
        botFather(),
        { bot: `@${BOT}`, as: bad, authorized_by_owner: true },
        ctx
      )
      await expect(result).rejects.toThrow('as:')
      expect(opened).toEqual([])
    }
  })

  it('logs one line naming the acting account and the bot, and no secret', async () => {
    const { ctx } = ownerSeeing([CONNECTED])
    const r = await run(botFather({ onUrl: flip }), asArgs(), ctx).result
    expect(r.status).toBe('enabled')
    const named = lines.filter(l => l.includes(CONNECTED))
    expect(named).toHaveLength(1)
    expect(named[0]).toBe(
      `[botfather-main-app] @${BOT} acting_as ok (account ${CONNECTED})`
    )
    // Every line still names the bot, and none of them carries a secret.
    for (const l of lines) {
      expect(l).toMatch(
        new RegExp(`^\\[botfather-main-app\\] @${BOT} \\w+ (ok|stop)`)
      )
      expect(l).not.toContain(SESSION)
      expect(l).not.toContain('test-alpha')
    }
  })

  it('a bot that account did not create stops at pick_bot, and no URL is sent', async () => {
    const fb = botFather({
      pages: [['@other_test_bot'], ['@third_test_bot']],
      onUrl: flip,
    })
    const { ctx } = ownerSeeing([CONNECTED])
    const r = await run(fb, asArgs(), ctx).result
    expect(r.status).toBe('stopped')
    expect(r.stopped_at).toBe('pick_bot')
    expect(r.acting_as).toBe(CONNECTED)
    expect(r.url_sent).toBe(false)
    expect(fb.sent).toEqual(['/mybots'])
    expect(r.reason).toContain(`@${BOT}`)
  })

  it('dry_run says whose account would act, and opens nothing', async () => {
    const fb = botFather()
    const { ctx } = ownerSeeing([CONNECTED])
    const { result, opened } = run(
      fb,
      asArgs(CONNECTED, { dry_run: true }),
      ctx
    )
    const r = await result
    expect(r.status).toBe('dry_run')
    expect(r.acting_as).toBe(CONNECTED)
    expect(opened).toEqual([])
    expect(fb.sent).toEqual([])
  })

  it('the registered tool takes `as`, and refuses it unconfirmed', async () => {
    const net = vi.fn()
    vi.stubGlobal('fetch', net)
    const { TOOLS_BY_NAME } = await import('./src/agent/tools')
    const tool = TOOLS_BY_NAME.get('botfather_main_app')!
    const props = (tool.parameters as { properties: Record<string, unknown> })
      .properties
    expect(Object.keys(props)).toContain('as')
    expect(Object.keys(props)).toContain('authorized_by_owner')
    const { ctx } = ownerSeeing([CONNECTED])
    await expect(
      tool.handler({ bot: `@${BOT}`, as: CONNECTED, dry_run: true }, ctx)
    ).rejects.toThrow('authorized_by_owner')
    expect(net).not.toHaveBeenCalled()
  })
})

describe('the registry', () => {
  it('is on /mcp, and never listed to a model turn inside the render', async () => {
    const { toMcpTools, toOpenAITools, DIRECT_CALL_ONLY } = await import(
      './src/agent/tools'
    )
    expect(toMcpTools().map(t => t.name)).toContain('botfather_main_app')
    expect(DIRECT_CALL_ONLY.has('botfather_main_app')).toBe(true)
    expect(toOpenAITools().map(t => t.function.name)).not.toContain(
      'botfather_main_app'
    )
  })
})

describe('the real BotFather adapter', () => {
  it('reads the newest message that is not ours, and presses by callback data', async () => {
    const invoked: any[] = []
    const gram = {
      sendMessage: vi.fn(async () => undefined),
      getMessages: vi.fn(async () => [
        { id: 12, out: true, message: 'https://app.t27.ai' },
        {
          id: 11,
          out: false,
          message: 'Settings for @neuro_test_bot.',
          editDate: 1700000000,
          replyMarkup: {
            className: 'ReplyInlineMarkup',
            rows: [
              {
                buttons: [
                  {
                    className: 'KeyboardButtonCallback',
                    text: 'Configure Mini App',
                    data: Buffer.from('x1'),
                  },
                  {
                    className: 'KeyboardButtonUrl',
                    text: 'Help',
                    url: 'https://core.telegram.org',
                  },
                ],
              },
            ],
          },
        },
      ]),
      invoke: vi.fn(async (r: unknown) => {
        invoked.push(r)
        return {}
      }),
    }
    const chat = mod.gramBotFather(gram)
    const m = await chat.latest()
    expect(m).toMatchObject({
      id: 11,
      editDate: 1700000000,
      text: 'Settings for @neuro_test_bot.',
    })
    expect(m!.buttons.map(b => [b.text, Boolean(b.data)])).toEqual([
      ['Configure Mini App', true],
      ['Help', false],
    ])
    await chat.press(11, m!.buttons[0].data!)
    expect(invoked[0].className).toBe('messages.GetBotCallbackAnswer')
    expect(invoked[0].peer).toBe('BotFather')
    expect(invoked[0].msgId).toBe(11)
    expect(Buffer.from(invoked[0].data).toString()).toBe('x1')
    await chat.send('/mybots')
    expect(gram.sendMessage).toHaveBeenCalledWith('BotFather', {
      message: '/mybots',
    })
  })
})

describe('the matching rules', () => {
  const b = (...labels: string[]) => labels.map(text => ({ text }))

  it('labels match exactly after trimming emoji and case, never as a substring', () => {
    expect(mod.labelKey('⚙️ Bot Settings')).toBe('bot settings')
    expect(mod.labelKey('@Neuro_Test_Bot')).toBe('@neuro_test_bot')
    const pick = mod.pickButton(
      b('Menu Button', 'Mini App Directory', 'Enable Mini App Notifications'),
      [
        ...mod.STEP_LABELS.configure_mini_app,
        ...mod.STEP_LABELS.enable_mini_app,
      ]
    )
    expect(pick).toEqual({ missing: true })
    expect(
      mod.pickButton(
        b('Menu Button', '📱 Mini App'),
        mod.STEP_LABELS.configure_mini_app
      )
    ).toEqual({
      found: { text: '📱 Mini App' },
    })
  })

  it('the next page is », never a back button', () => {
    expect(mod.isNextPage('»')).toBe(true)
    expect(mod.isNextPage('Next »')).toBe(true)
    expect(mod.isNextPage('« Back to Bots List')).toBe(false)
    expect(mod.isNextPage('Bot Settings')).toBe(false)
  })
})
