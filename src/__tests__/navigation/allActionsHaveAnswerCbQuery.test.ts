/**
 * Автотест: каждый bot.action() вызывает answerCbQuery.
 *
 * Перебирает все файлы в src/, находит каждый вызов bot.action(...),
 * и проверяет, что обработчик вызывает ctx.answerCbQuery() — либо прямо
 * внутри inline-обработчика, либо внутри обёртки (withErrorHandling,
 * createSceneActionHandler), либо в целевой именованной функции.
 *
 * Без answerCbQuery Telegram показывает вечные «часики» на кнопке.
 */

import { describe, it, expect } from 'vitest'
import * as fs from 'fs'
import * as path from 'path'
import * as ts from 'typescript'

const ROOT = path.resolve(__dirname, '../../..')
const SRC = path.join(ROOT, 'src')

function collectTsFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...collectTsFiles(full))
    else if (entry.name.endsWith('.ts') && !entry.name.includes('__tests__'))
      out.push(full)
  }
  return out
}

/** Вызов bot.action(...): файл, строка, паттерн, полный текст аргументов. */
interface BotActionCall {
  file: string
  line: number
  pattern: string
  argsText: string
}

function findBotActionCalls(src: string, filePath: string): BotActionCall[] {
  const results: BotActionCall[] = []
  const sf = ts.createSourceFile('x.ts', src, ts.ScriptTarget.Latest, true)

  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node)) {
      const expr = node.expression
      if (
        ts.isPropertyAccessExpression(expr) &&
        expr.name.text === 'action' &&
        (expr.expression.getText(sf) === 'bot' ||
          expr.expression.getText(sf) === 'this.bot')
      ) {
        const line = sf.getLineAndCharacterOfPosition(node.getStart()).line + 1
        const firstArg = node.arguments[0]
        const pattern =
          firstArg && ts.isStringLiteral(firstArg)
            ? firstArg.text
            : firstArg && ts.isRegularExpressionLiteral(firstArg)
              ? firstArg.getText(sf)
            : '<unknown>'

        // Полный текст всех аргументов (от открывающей скобки вызова до закрывающей)
        const callExpr = node as ts.CallExpression
        const openParen = src.indexOf('(', callExpr.expression.getEnd(sf))
        const argsStart = openParen + 1
        const argsEnd = node.getLastToken(sf)!.getEnd(sf)
        const argsText = src.slice(argsStart, argsEnd)

        results.push({ file: filePath, line, pattern, argsText })
      }
    }
    node.forEachChild(visit)
  }
  visit(sf)
  return results
}

/**
 * Ищет answerCbQuery в тексте аргументов вызова bot.action().
 * Обрабатывает inline-стрелочки, withErrorHandling, createSceneActionHandler.
 */
function hasAnswerCbQueryInArgs(argsText: string): boolean {
  return /answerCbQuery\s*\(/.test(argsText)
}

/**
 * Именованные функции, импортируемые в bot.action() и вызывающие
 * answerCbQuery внутри своего тела (проверено в коде). Они не определяются
 * в том же файле, что и вызов bot.action(), поэтому статический поиск их не
 * находит — сверяемся со списком вручную проверенных.
 */
const KNOWN_ANSWER_CB_QUERY_HANDLERS = new Set([
  'handleCancel',
  'handleTopUp',
  'handlePaymentPolicyInfo',
  'handleVideoStatusUpdate',
  'handleLevel1', 'handleLevel2', 'handleLevel3', 'handleLevel4',
  'handleLevel5', 'handleLevel6', 'handleLevel7', 'handleLevel8',
  'handleLevel9', 'handleLevel10', 'handleLevel11', 'handleLevel12',
  'handleLevel13', 'handleQuestComplete',
])

/**
 * Фабрики обработчиков, которые сами вставляют answerCbQuery в возвращаемую
 * функцию (проверено в коде). Вызовы bot.action(createSceneActionHandler(...))
 * и т.п. безопасны без прямой проверки argsText.
 */
const KNOWN_ACTION_FACTORIES = new Set([
  'createGlobalCancelHandler',
  'createSceneActionHandler',
  'createMessageActionHandler',
])

/**
 * Для именованной функции (handleLevel1, handleTopUp и т.д.) ищет её
 * определение в том же файле и проверяет наличие answerCbQuery в теле.
 */
function findNamedFunctionBody(
  src: string,
  funcName: string
): string | undefined {
  const sf = ts.createSourceFile('x.ts', src, ts.ScriptTarget.Latest, true)
  let found: string | undefined

  const visit = (node: ts.Node): void => {
    if (found) return
    if (
      ts.isFunctionDeclaration(node) &&
      node.name?.text === funcName
    ) {
      found = node.body.getText(sf)
      return
    }
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === funcName &&
      node.initializer &&
      (ts.isArrowFunction(node.initializer) ||
        ts.isFunctionExpression(node.initializer))
    ) {
      found = node.initializer.body.getText(sf)
      return
    }
    node.forEachChild(visit)
  }
  visit(sf)
  return found
}

describe('all bot.action handlers call answerCbQuery', () => {
  it('every bot.action() in src/ calls answerCbQuery somewhere in its handler chain', () => {
    const files = collectTsFiles(SRC)
    const failures: Array<{ file: string; line: number; pattern: string }> = []

    for (const file of files) {
      const src = fs.readFileSync(file, 'utf8')
      const calls = findBotActionCalls(src, file)

      for (const call of calls) {
        // 1. Прямая проверка: answerCbQuery внутри аргументов вызова
        // (покрывает inline-стрелочки и withErrorHandling обёртки, где
        // answerCbQuery вызывается прямо в переданной функции)
        if (hasAnswerCbQueryInArgs(call.argsText)) continue

        // 2. Вызов через известную фабрику (createSceneActionHandler и т.п.),
        // которая сама вставляет answerCbQuery в возвращаемый обработчик
        const factoryMatch = call.argsText.match(
          /,\s*([A-Za-z_$][\w$]*)\s*\(/
        )
        if (factoryMatch && KNOWN_ACTION_FACTORIES.has(factoryMatch[1])) {
          continue
        }

        // 3. Если внутри argsText упоминается имя функции из белого списка
        // (срабатывает, когда withErrorHandling оборачивает вызов такой
        // функции — answerCbQuery уже добавлен в тело функции)
        let knownHandlerFound = false
        for (const known of KNOWN_ANSWER_CB_QUERY_HANDLERS) {
          if (call.argsText.includes(known)) {
            const knownRe = new RegExp(
              `(^|[\\s(,])${known}([\\s)();]|$)`,
            )
            if (knownRe.test(call.argsText)) {
              knownHandlerFound = true
              break
            }
          }
        }
        if (knownHandlerFound) continue

        // 4. Если второй аргумент — имя функции из белого списка
        // (в конце argsText, например bot.action('x', handleTopUp))
        const secondArgMatch = call.argsText.match(
          /,\s*([A-Za-z_$][\w$]*)\s*[)\s]*$/
        )
        if (secondArgMatch) {
          const funcName = secondArgMatch[1]
          if (KNOWN_ANSWER_CB_QUERY_HANDLERS.has(funcName)) continue
          // Или ищем определение функции в этом же файле
          const funcBody = findNamedFunctionBody(src, funcName)
          if (funcBody && /answerCbQuery\s*\(/.test(funcBody)) continue
        }

        failures.push({
          file: path.relative(ROOT, call.file),
          line: call.line,
          pattern: call.pattern,
        })
      }
    }

    if (failures.length > 0) {
      const list = failures
        .map(f => `  ${f.file}:${f.line} — bot.action(${f.pattern})`)
        .join('\n')
      throw new Error(
        `Following bot.action() handlers do NOT call answerCbQuery (eternal spinner risk):\n${list}`
      )
    }
  })
})
