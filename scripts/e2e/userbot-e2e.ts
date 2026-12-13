#!/usr/bin/env node
/**
 * Userbot E2E test: send /start to @t27ai_bot as a real user, read the reply,
 * and assert its content. Validates the full chain: bot process → language
 * middleware → command handler → reply text → inline keyboard buttons.
 *
 * Usage:
 *   TG_API_ID=... TG_API_HASH=... TELEGRAM_SESSION_STRING=... npx tsx scripts/e2e/userbot-e2e.ts
 *
 * The session string can be read from the tg_sessions table on givel-vps:
 *   ssh givel-vps "docker exec t27ai-db psql -U t27ai -d t27ai -t -c \"SELECT session FROM tg_sessions WHERE telegram_id = '144022504';\""
 *
 * Never put the session string in a tracked file. Read it from env or the DB.
 */
import { TelegramClient } from 'telegram'
import { StringSession } from 'telegram/sessions'

const API_ID = Number(process.env.TG_API_ID || 0)
const API_HASH = process.env.TG_API_HASH || ''
const SESSION = process.env.TELEGRAM_SESSION_STRING || ''
const BOT = 't27ai_bot'

if (!API_ID || !API_HASH || !SESSION) {
  console.error('Missing TG_API_ID, TG_API_HASH, or TELEGRAM_SESSION_STRING')
  console.error(
    'Read the session from: ssh givel-vps "docker exec t27ai-db psql -U t27ai -d t27ai -t -c \\"SELECT session FROM tg_sessions WHERE telegram_id = \'144022504\';\\""'
  )
  process.exit(1)
}

interface Check {
  name: string
  pass: boolean
}

const results: Check[] = []
const check = (name: string, pass: boolean) => {
  results.push({ name, pass })
  console.log(`  ${pass ? '✅' : '❌'} ${name}`)
}

async function main() {
  const client = new TelegramClient(
    new StringSession(SESSION),
    API_ID,
    API_HASH,
    { connectionRetries: 3 }
  )
  await client.connect()
  console.log('Connected to Telegram as user')

  // ── Test 1: /start ────────────────────────────────────────────────────
  console.log('\n--- /start ---')
  await client.sendMessage(BOT, { message: '/start' })
  await new Promise(r => setTimeout(r, 4000)) // wait for bot reply

  const startReply = await client.getMessages(BOT, { limit: 1 })
  const startText = startReply[0]?.message || ''
  console.log(`Reply length: ${startText.length}`)

  check('Reply is not empty', startText.length > 50)
  check('Contains "Agent" (English)', startText.includes('Agent'))
  check('Contains "Club" (English)', startText.includes('Club'))
  check('Contains "Profile" (English)', startText.includes('Profile'))
  check('Does NOT contain "Улей" (removed)', !startText.includes('Улей'))
  check('Does NOT contain "Штурман" (removed)', !startText.includes('Штурман'))
  check('Contains "t27.ai" reference', startText.includes('t27.ai'))

  // Check inline keyboard buttons
  const kb = startReply[0]?.replyMarkup
  const buttons = kb?.rows?.flatMap((r: any) => r.buttons) || []
  const webAppButtons = buttons.filter((b: any) => b.web_app)
  const webAppUrls = webAppButtons.map((b: any) => b.web_app.url)
  check('Has web_app buttons', webAppButtons.length > 0)
  check(
    'Web app URL is app.t27.ai',
    webAppUrls.some((u: string) => u.includes('app.t27.ai'))
  )
  check(
    'No Railway URLs in buttons',
    !webAppUrls.some((u: string) => u.includes('railway'))
  )

  // ── Test 2: /price ────────────────────────────────────────────────────
  console.log('\n--- /price ---')
  await client.sendMessage(BOT, { message: '/price' })
  await new Promise(r => setTimeout(r, 3000))
  const priceReply = await client.getMessages(BOT, { limit: 1 })
  const priceText = priceReply[0]?.message || ''
  check('Price reply is not empty', priceText.length > 20)

  // ── Test 3: /browser ──────────────────────────────────────────────────
  console.log('\n--- /browser ---')
  await client.sendMessage(BOT, { message: '/browser' })
  await new Promise(r => setTimeout(r, 3000))
  const browserReply = await client.getMessages(BOT, { limit: 1 })
  const browserButtons =
    browserReply[0]?.replyMarkup?.rows?.flatMap((r: any) => r.buttons) || []
  const browserUrls = browserButtons
    .filter((b: any) => b.web_app)
    .map((b: any) => b.web_app.url)
  check('Browser has web_app buttons', browserButtons.length > 0)
  check(
    'Browser URL is app.t27.ai',
    browserUrls.some((u: string) => u.includes('app.t27.ai'))
  )
  check(
    'Browser has no Railway URLs',
    !browserUrls.some((u: string) => u.includes('railway'))
  )

  // ── Summary ───────────────────────────────────────────────────────────
  const passed = results.filter(r => r.pass).length
  const total = results.length
  console.log(`\n${'='.repeat(50)}`)
  console.log(`Results: ${passed}/${total} passed`)
  if (passed < total) {
    console.log('\nFailed:')
    for (const r of results.filter(r => !r.pass)) {
      console.log(`  ❌ ${r.name}`)
    }
  }

  await client.disconnect()
  process.exit(passed === total ? 0 : 1)
}

main().catch(e => {
  console.error('E2E test failed:', e.message)
  process.exit(1)
})
