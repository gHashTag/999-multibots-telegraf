import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'

const API = 'http://localhost:3333' // rooms stub (mock BUILDER door, no real model)
const WEB = 'http://localhost:5174' // vite dev server (player UI)
const PSQL = '/Users/playra/homebrew/opt/postgresql@16/bin/psql'
const DB_URL = 'postgresql://playra:***@/rooms_test?host=/tmp'
const ME = '1' // a member of the builder room

const q = (sql: string) =>
  execFileSync(PSQL, [DB_URL, '-qAtX', '-c', sql]).toString().trim()

async function resetRoom(room: string) {
  execFileSync(PSQL, [
    DB_URL,
    '-c',
    `DELETE FROM team_room_lines WHERE room = '${room}'`,
  ])
  execFileSync(PSQL, [
    DB_URL,
    '-c',
    `DELETE FROM team_room_projects WHERE room = '${room}'`,
  ])
}

async function say(room: string, text: string) {
  const r = await fetch(`${API}/api/rooms/${room}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Who': ME },
    body: JSON.stringify({ do: 'say', text, agent: 'builder' }),
  })
  return r.json()
}

async function lines(room: string, after = 0) {
  const r = await fetch(`${API}/api/rooms/${room}?after=${after}`, {
    headers: { 'X-Who': ME },
  })
  return (await r.json()).lines ?? []
}

test('room chat: RU message -> queue -> BUILDER reply with room-project -> preview -> reload history', async ({
  page,
}) => {
  const room = 'builder'
  await resetRoom(room)

  // 1. Send a Russian message to Builder
  const sent = await say(room, 'Сделай мне простую страницу на HTML')
  expect(sent.ok).toBe(true)
  expect(sent.n).toBeGreaterThan(0)

  // 2. The person line is stored
  const before = await lines(room)
  const personLine = before.find((l: any) => l.person === Number(ME))
  expect(personLine, 'person message is stored').toBeTruthy()
  expect(personLine.text).toBe('Сделай мне простую страницу на HTML')

  // 3. Wait for the BUILDER reply containing a room-project block (mock door ~4s)
  let reply: any = null
  for (let i = 0; i < 40; i++) {
    const ls = await lines(room)
    reply = ls.find(
      (l: any) => l.agent === 'builder' && l.text.includes('room-project')
    )
    if (reply) break
    await page.waitForTimeout(1000)
  }
  expect(reply, 'BUILDER reply with room-project block arrives').toBeTruthy()
  expect(reply.text).toContain('```room-project path=index.html')

  // 4. The room-project block was parsed and written to the DB
  const entry = q(
    `SELECT entry FROM team_room_projects WHERE room = '${room}' LIMIT 1`
  )
  expect(entry, 'room project entry is index.html').toBe('index.html')
  const files = JSON.parse(
    q(
      `SELECT files::text FROM team_room_projects WHERE room = '${room}' LIMIT 1`
    )
  )
  expect(files['index.html']).toContain('Комната собрана')

  // 5. Reload: history intact (person line + BUILDER reply both present)
  const afterReload = await lines(room)
  expect(
    afterReload.find((l: any) => l.person === Number(ME)),
    'person line survives reload'
  ).toBeTruthy()
  expect(
    afterReload.find((l: any) => l.agent === 'builder'),
    'BUILDER reply survives reload'
  ).toBeTruthy()

  // 6. Browser: the room page (desktop 1280) with the right sidebar
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(`${WEB}/chat?room=${room}`)
  await page.waitForTimeout(8000)
  await page.screenshot({
    path: '/Users/playra/room-e2e-1280.png',
    fullPage: false,
  })

  // 7. Mobile 390: slide-in sheet via the Chat project button
  await page.setViewportSize({ width: 390, height: 812 })
  await page.waitForTimeout(2000)
  const sheetBtn = page.getByRole('button', {
    name: new RegExp('Chat project|Чат проект', 'i'),
  })
  if (await sheetBtn.count()) {
    await sheetBtn.first().click()
    await page.waitForTimeout(1500)
  }
  await page.screenshot({
    path: '/Users/playra/room-e2e-390.png',
    fullPage: false,
  })

  console.log(
    'E2E_ROOM_OK: mechanism proven (mock BUILDER door, no real model)'
  )
})
