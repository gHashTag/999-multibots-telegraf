#!/usr/bin/env node
/**
 * tri live <url> <marker> [--once]: is THIS release the one that answers?
 * Law: automation/live-mark.t27. It only asks (GET), past every cache, and
 * says yes when a full answer holds the marker. Exit: 0 live, 1 not, 2 usage.
 */
import { setTimeout as sleep } from 'node:timers/promises'
import * as law from './spec/live-mark.gen.ts'
import { isLive, markOk } from './spec/live-mark.logic.ts'

const args = process.argv.slice(2)
const once = args.includes('--once')
const [url, mark = ''] = args.filter(a => a !== '--once')
if (!URL.canParse(url ?? '') || !markOk(mark.length)) {
  console.error(
    `usage: tri live <url> <marker of this release, ${law.MARK_MIN} letters or more> [--once]`
  )
  process.exit(2)
}

async function look() {
  const u = new URL(url)
  u.searchParams.set('live', String(Date.now()))
  try {
    const r = await fetch(u, {
      headers: { 'Cache-Control': 'no-cache', 'User-Agent': 'tri-live' },
      signal: AbortSignal.timeout(law.ASK_MS),
    })
    const text = await r.text()
    return {
      live: isLive(r.status, text.includes(mark)),
      word: `${r.status}, ${text.length} letters, marker ${text.includes(mark) ? 'found' : 'NOT found'}`,
    }
  } catch (e) {
    return { live: false, word: `no answer (${e.name})` }
  }
}

const looks = once ? 1 : law.LOOKS
for (let i = 1; i <= looks; i++) {
  const { live, word } = await look()
  console.log(`${live ? 'LIVE' : 'not live'} ${url}: ${word}`)
  if (live) process.exit(0)
  if (i < looks) await sleep(law.GAP_S * 1000)
}
process.exit(1)
