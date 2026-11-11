/**
 * T27AI AGENT: THE SKELETON OF THE CODING + TEACHING LOOP.
 *
 * Router -> Planner -> Executor -> Critic -> Memory, in one file on purpose:
 * until a second stage proves itself, a split into five modules would only
 * hide the loop. The planner is the only stubbed part -- it returns a fixed
 * step list; everything it drives is real (compiler, progress, answers).
 *
 * The bot stays Russian: every `said` string here is what the person reads.
 * This handler is scoped to @t27ai_bot only (BOT_TOKEN_12); the other ten
 * bots keep their own behaviour.
 */
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import type { Context, Telegraf } from 'telegraf'
import { runCompiler, compilerAvailable } from '../../services/compilerService'
import { Markup } from 'telegraf'
import { currentLesson, getProgress } from '../../services/courseProgress'

const OWNER_BOT = 't27ai_bot'

interface Step {
  kind: 'explain' | 'compile' | 'task' | 'verdict'
  said: string // what the person reads after the step
  source?: string // for compile: the .t27 the user sent
}

/* ------------------------------------------------------------------ */
/* ROUTER: is this update the agent's business at all?                 */

function botUsername(
  ctx: Context & { botInfo?: { username?: string } }
): string | undefined {
  return ctx.botInfo?.username
}

export function isAddressedToAgent(ctx: Context): boolean {
  if (botUsername(ctx as never) !== OWNER_BOT) return false
  const msg = ctx.message as { text?: string } | undefined
  return Boolean(msg?.text)
}

/* ------------------------------------------------------------------ */
/* PLANNER (stub): a fixed loop until the LLM planner lands.           */

export function plan(ctx: Context): Step[] {
  const msg = ctx.message as { text?: string } | undefined
  const text = (msg?.text ?? '').trim()
  const source = extractCode(text)
  if (source) {
    return [
      { kind: 'compile', said: 'Прогоняю через t27c…', source },
      { kind: 'verdict', said: '' },
    ]
  }
  return [{ kind: 'explain', said: text }]
}

/**
 * A fenced block or a bare `.t27`-looking snippet counts as code. Lesson
 * answers arrive as fenced blocks in the club chat; a bare snippet keeps
 * mobile users one tap away from a check.
 */
export function extractCode(text: string): string | null {
  const fence = text.match(/```[a-z0-9_-]*\n([\s\S]*?)```/)
  if (fence) return fence[1].trim()
  if (/\b(module|spec|assert|fn|test)\b/.test(text) && /\n/.test(text)) {
    return text
  }
  return null
}

/* ------------------------------------------------------------------ */
/* EXECUTOR: run what the plan says.                                   */

async function execute(step: Step, _userId: number): Promise<string> {
  switch (step.kind) {
    case 'compile': {
      if (!compilerAvailable('t27c')) {
        return 'Компилятор ещё не подключён к боту — код принял, проверю, как только t27c встанет в контейнер.'
      }
      const dir = await mkdtemp(path.join(tmpdir(), 't27-agent-'))
      const file = path.join(dir, 'lesson.t27')
      await writeFile(file, step.source ?? '', 'utf8')
      const r = await runCompiler(file, { compiler: 't27c' })
      return r.ok
        ? `${r.said}\n\n\`\`\`\n${r.stdout}\n\`\`\``
        : `${r.said}\n\nОтвет ��омпилятора:\n\`\`\`\n${r.stderr || r.stdout}\n\`\`\``
    }
    case 'verdict':
      return ''
    default:
      return step.said
  }
}

/* ------------------------------------------------------------------ */
/* CRITIC: one place that decides retry vs answer (skeleton).          */

export function critic(outputs: string[]): string {
  return outputs.filter(Boolean).join('\n\n')
}

/* ------------------------------------------------------------------ */
/* HANDLERS                                                            */

export async function handleAgentMessage(ctx: Context): Promise<void> {
  const userId = ctx.from?.id
  if (!userId) return
  const lesson = await currentLesson(userId).catch(() => null)
  const prefix = lesson
    ? `Урок ${lesson.lesson_no} (попытка ${lesson.attempts}). `
    : 'Начинаем урок 1. '

  const steps = plan(ctx)
  const outputs: string[] = []
  for (const step of steps) {
    outputs.push(await execute(step, userId))
  }
  await ctx.reply(prefix + critic(outputs))
}

export async function handleCourseCommand(ctx: Context): Promise<void> {
  const userId = ctx.from?.id
  if (!userId) return
  const progress = await getProgress(userId).catch(() => [])
  const passed = progress.filter(p => p.status === 'passed').length
  const next = progress.find(p => p.status !== 'passed')
  const lessonNo = next ? next.lesson_no : 1
  // The lesson's real UI is the generated browser page (the factory's page
  // stage over the .t27 spec); the chat stays a status line, the deep link
  // opens the page. The still PNG remains the preview/fallback only.
  const base = process.env.LESSON_WEB_URL
  const keyboard = base
    ? Markup.inlineKeyboard([
        Markup.button.url(
          `Открыть урок ${lessonNo}`,
          `${base.replace(/\/$/, '')}/widgets/lesson-0${Math.min(lessonNo, 9)}/`
        ),
      ])
    : undefined
  await ctx.reply(
    `Курс «t27 basics»: пройдено ${passed} из 27.\n` +
      `Пришли решение урока как \`\`\`-блок — прогоню через компилятор и разберу ошибки по-русски.`,
    keyboard
  )
}

export function registerAgentHandler(bot: Telegraf): void {
  bot.command('course', handleCourseCommand)
  bot.on('text', handleAgentMessage)
}
