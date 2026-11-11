/**
 * T27AI AGENT: COMPILER SERVICE.
 *
 * The agent's executor runs user code through the real t27 compilers.
 * t27c compiles a spec; t27b is the interpreter (and the only one that can
 * run @extern specs). Both live as binaries beside the bot in the container
 * (T27C_BIN / T27B_BIN, default ./bin/t27c and ./bin/t27b); nothing here
 * rebuilds them or touches the compiler lane -- this file is a caller.
 *
 * RU-diagnosis: compiler stderr is English; the person reads Russian. Every
 * known failure class maps to a short human sentence plus the original line,
 * so the answer never invents a diagnosis it did not see.
 */
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'

export type CompilerName = 't27c' | 't27b'

export interface CompileResult {
  ok: boolean
  /** compiler exit code, or -1 on timeout / spawn failure */
  code: number
  stdout: string
  stderr: string
  /** human answer in Russian: diagnosis + the compiler's own words */
  said: string
  timedOut: boolean
}

const DEFAULT_TIMEOUT_MS = 15_000
const MAX_OUTPUT = 8_000

function binaryFor(name: CompilerName): string {
  const env = name === 't27c' ? process.env.T27C_BIN : process.env.T27B_BIN
  const bin = env || path.join(process.cwd(), 'bin', name)
  return bin
}

export function compilerAvailable(name: CompilerName = 't27c'): boolean {
  return existsSync(binaryFor(name))
}

/*
 * KNOWN FAILURES -> RU. Order matters: the first matching rule wins, and the
 * substring is what the compiler actually prints, verified on real runs.
 * Anything unmatched falls through to "the compiler refused" + raw stderr.
 */
const DIAGNOSES: Array<[RegExp, string]> = [
  [
    /parse error|unexpected token|expected/i,
    'Не смог разобрать файл: где-то опечатка в синтаксисе .t27.',
  ],
  [
    /unknown (?:type|identifier|module)|not found in scope|undefined/i,
    'Имя, которого нет: тип, функция или модуль не объявлены (или опечатка).',
  ],
  [
    /seal|hash mismatch/i,
    'Сейл не сходится: спецификация менялась после печати — нужен новый seal.',
  ],
  [
    /non-ascii|cyrillic/i,
    'В исходнике не-ASCII символ: закон L3 требует ASCII в коде (комментарии — тоже).',
  ],
  [
    /test|invariant/i,
    'Файл не проходит тест/invariant из самой спеки — код не совпал с обещанием.',
  ],
  [
    /timeout|too (?:long|deep)|recursion/i,
    'Слишком долго или слишком глубоко: компилятор остановил работу по лимиту.',
  ],
  [
    /width|overflow|range/i,
    'Число не влезает: разрядность/диапазон вне допустимого.',
  ],
]

export function diagnoseRus(stderr: string): string {
  for (const [re, said] of DIAGNOSES) {
    if (re.test(stderr)) return said
  }
  return 'Компилятор отказал — точная причина в его ответе ниже.'
}

function clip(s: string): string {
  return s.length > MAX_OUTPUT ? s.slice(0, MAX_OUTPUT) + '\n…(обрезано)' : s
}

export function runCompiler(
  sourcePath: string,
  opts: { compiler?: CompilerName; timeoutMs?: number; args?: string[] } = {}
): Promise<CompileResult> {
  const name = opts.compiler ?? 't27c'
  const bin = binaryFor(name)
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS
  return new Promise(resolve => {
    if (!existsSync(bin)) {
      resolve({
        ok: false,
        code: -1,
        stdout: '',
        stderr: `binary not found: ${bin}`,
        said: `Компилятор ${name} не найден рядом с ботом (${bin}) — положите бинарник или задайте T27${name === 't27c' ? 'C' : 'B'}_BIN.`,
        timedOut: false,
      })
      return
    }
    if (!existsSync(sourcePath)) {
      resolve({
        ok: false,
        code: -1,
        stdout: '',
        stderr: `source not found: ${sourcePath}`,
        said: 'Файл с кодом не сохранился перед запуском — это моя ошибка, а не ваша. Пришлите решение ещё раз.',
        timedOut: false,
      })
      return
    }
    let stdout = ''
    let stderr = ''
    const timedOut = false
    const child = spawn(bin, [...(opts.args ?? []), sourcePath], {
      timeout: timeoutMs,
    })
    child.stdout.on('data', d => {
      stdout += d
    })
    child.stderr.on('data', d => {
      stderr += d
    })
    child.on('error', err => {
      resolve({
        ok: false,
        code: -1,
        stdout,
        stderr: String(err),
        said: 'Не удалось запустить компилятор.',
        timedOut: false,
      })
    })
    child.on('close', code => {
      const ok = code === 0
      resolve({
        ok,
        code: code ?? -1,
        stdout: clip(stdout),
        stderr: clip(stderr),
        said: ok ? 'Скомпилировалось без ошибок.' : diagnoseRus(stderr),
        timedOut,
      })
    })
    child.on('exit', () => {
      /* close follows */
    })
  })
}
