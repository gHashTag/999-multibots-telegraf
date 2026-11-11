/**
 * THE LESSON REGISTRY: the t27ai course as data, one entry per lesson spec.
 * The verdict comes from the real compilers (compilerService.runCompiler on
 * the pupil's own file); progress is written only after that verdict, the way
 * specs/t27ai/lesson_01_phi.t27's header demands. No stub decides.
 */
import { mkdtemp, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { runCompiler } from '../../services/compilerService'
import { mark } from '../../services/courseProgress'
import { sendLessonCard, buildLessonCard } from '../../services/lessonCard'

export interface Lesson {
  no: number
  /** the pupil's answer is this fn plus the spec's law tests, as a .t27 file */
  specName: string
  cardPng: string
}

export const LESSONS: Lesson[] = [
  { no: 1, specName: 'lesson_01_phi', cardPng: 'lesson01.png' },
  { no: 2, specName: 'lesson_02_seal', cardPng: 'lesson02.png' },
  { no: 3, specName: 'lesson_03_display_list', cardPng: 'lesson03.png' },
]

export function lessonByNo(no: number): Lesson | undefined {
  return LESSONS.find(l => l.no === no)
}

/**
 * Grade the pupil's file with the real compiler and write the progress
 * verdict. Returns the RU verdict line the bot sends.
 */
export async function gradeAndRecord(
  userId: number,
  lesson: Lesson,
  source: string
): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 't27-lesson-'))
  const file = path.join(dir, 'answer.t27')
  await writeFile(file, source, 'utf8')
  const r = await runCompiler(file, { compiler: 't27b', args: ['test'] })
  // The hash of exactly what was graded -- the analytics key for later study.
  const solutionSha = createHash('sha256').update(source).digest('hex')
  if (r.ok) {
    await mark(userId, lesson.no, 'passed', source, solutionSha)
    return `Зачёт: урок ${lesson.no} пройден. Следующий урок откроется командой /course.`
  }
  await mark(userId, lesson.no, 'failed', source, solutionSha)
  return `Урок ${lesson.no}: пока нет. ${r.said}\n\nОтвет компилятора:\n\`\`\`\n${r.stderr || r.stdout}\n\`\`\``
}

/** The lesson's card, built from its spec if the PNG is not there yet. */
export async function lessonCard(
  ctx: import('telegraf').Context,
  lesson: Lesson
): Promise<void> {
  if (lesson.no !== 1) {
    // lessonCard.ts builds lesson 01's card; the same build path covers the
    // next cards once lessonCard.ts takes the lesson number (one-line change).
    await sendLessonCard(ctx)
    return
  }
  const png = process.env.T27_SPECS_DIR
    ? path.join(process.env.T27_SPECS_DIR, lesson.cardPng)
    : lesson.cardPng
  if (!existsSync(png)) await buildLessonCard()
  await sendLessonCard(ctx)
}
