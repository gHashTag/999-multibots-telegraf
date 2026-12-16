/**
 * THE GENERATED FILE IS THE COMPILER'S, NOT THE HOST'S.
 *
 * The spec is of record and `src/spec/*.gen.ts` is its `t27c gen-ts` output.
 * This test is the binding that keeps the two from parting: it runs the
 * compiler on each spec bound in this refactor and compares its output to the
 * vendored file byte for byte. A hand-edited generated file fails here even
 * when its numbers still agree with the spec.
 *
 * Run it with `t27c` on PATH (this Mac: `export PATH="$HOME/.t27os/bin:$PATH"`).
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const T27C = process.env.T27C || 't27c'
const SPECS = ['split-reel', 'leela-canon', 'reel-factory'] as const

describe('the vendored gen files are the t27c output', () => {
  for (const id of SPECS) {
    it(`${id}.gen.ts is byte-identical to t27c gen-ts ${id}.t27`, () => {
      const dir = join(__dirname, '..', '..', 'src', 'spec')
      const generated = execFileSync(T27C, ['gen-ts', join(dir, `${id}.t27`)], {
        encoding: 'utf8',
      })
      const vendored = readFileSync(join(dir, `${id}.gen.ts`), 'utf8')
      expect(vendored).toBe(generated)
    }, 120_000)
  }
})
