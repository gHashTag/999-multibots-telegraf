/**
 * THE LESSON CARD ADAPTER: the t27ai lesson's still card, built from the
 * spec, sent as Telegram media.
 *
 * THE CHAIN (measured 2026-11-11, worktree t27ai-bot-mvp):
 *   t27b build specs/t27ai/lesson_01_still_main.t27 -o lesson01.o   (.o = the
 *     Mach-O/ELF object; the artefact that runs, never sent to the user)
 *   cc lesson01.o -o lesson01 && ./lesson01 > lesson01.ppm          (P6 bytes)
 *   sips -s format png lesson01.ppm --out lesson01.png              (the card)
 * One spec (specs/t27ai/lesson_01_phi.t27) carries the lesson's words; the
 * still spec reads those constants, so a word change re-cards at the next
 * build with no hand-written markup.
 */
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import type { Context } from 'telegraf'

const T27B = process.env.T27B_BIN || '/usr/local/bin/t27b'
const SPECS_DIR = process.env.T27_SPECS_DIR || 'specs/t27ai'
const CARD_PNG = path.join(SPECS_DIR, 'lesson01.png')

function run(cmd: string, args: string[], timeoutMs = 30_000): Promise<number> {
  return new Promise(resolve => {
    const child = spawnSync(cmd, args, { timeout: timeoutMs })
    resolve(child.status ?? -1)
  })
}

/** Build the card from the spec; true when the PNG exists afterwards. */
export async function buildLessonCard(): Promise<boolean> {
  if (!existsSync(T27B)) return false
  const obj = path.join(SPECS_DIR, 'lesson01.o')
  const bin = path.join(SPECS_DIR, 'lesson01')
  const ppm = path.join(SPECS_DIR, 'lesson01.ppm')
  if (
    (await run(T27B, [
      'build',
      path.join(SPECS_DIR, 'lesson_01_still_main.t27'),
      '-o',
      obj,
    ])) !== 0
  )
    return false
  if ((await run('cc', [obj, '-o', bin])) !== 0) return false
  if ((await run(bin, [], 10_000)) !== 0) return false
  return (
    (await run('sips', ['-s', 'format', 'png', ppm, '--out', CARD_PNG])) ===
      0 && existsSync(CARD_PNG)
  )
}

/** Send the card as a photo; builds it first if the PNG is absent. */
export async function sendLessonCard(ctx: Context): Promise<void> {
  if (!existsSync(CARD_PNG) && !(await buildLessonCard())) {
    await ctx.reply(
      'Карточка урока ещё не собрана: t27b недоступен в контейнере. Урок работает текстом.'
    )
    return
  }
  await ctx.replyWithPhoto(
    { source: CARD_PNG },
    { caption: 'Урок 01: phi. Пришли решение ```-блоком.' }
  )
}
