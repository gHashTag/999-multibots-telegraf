import { readFileSync, writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  commandFor,
  isCyrillic,
  lintTex,
  mdToLatex,
  withFont,
  allowCompile,
  resetPaperBudgetForTests,
  compileTex,
  type Exec,
} from './paper'

/*
 * THE PAPER CORE (chat-studio.t27 v5, PAPER_IN: the scientist's chat carries
 * a live PDF panel). The converter is the measured plugin contract (the
 * plugin's Python, sci-paper-pdf, ported): a blank line closes a paragraph,
 * headings map to sections, math lines stand alone, the special characters
 * are escaped. The lint is the canon's red lines read off the source. The
 * command is OURS, never the request's, and a sandbox that ran nothing is
 * `compiled: false` — "не запускалось", not "собралось" (the hdl-run law).
 */

const md = [
  '# Headline',
  '',
  'Some *bold* and $x_i$ inline.',
  '',
  'The anchor: $\\phi^2 + 1/\\phi^2 = 3$ stands on its line.',
  '',
  '- one',
  '- two',
  '',
  '## Method',
  '',
  'A _long_ 10–20 em dash.',
].join('\n')

describe('the converter', () => {
  it('a blank line closes a paragraph and a heading becomes a section', () => {
    const tex = mdToLatex(md)
    expect(tex).toContain('\\section{Headline}')
    expect(tex).toContain('Some \\textit{bold} and $x_i$ inline.')
    expect(tex).toContain('\\begin{itemize}')
    expect(tex).toContain('\\item one')
    expect(tex).toContain(
      'The anchor: $\\phi^2 + 1/\\phi^2 = 3$ stands on its line.'
    )
    expect(tex).toContain('\\subsection{Method}')
    // underscores escape as text (the plugin table); *italic* is the italic form
    expect(tex).toContain('A \\_long\\_')
    // unicode dashes are not rewritten (ASCII-only canon flags them in lint)
    expect(tex).toContain('10–20')
    // paragraphs are single lines: a source line is one paragraph
    const body = tex.split('\n')
    expect(
      body.filter(l => l === 'Some \\textit{bold} and $x_i$ inline.').length
    ).toBe(1)
  })

  it('the special characters survive as text (the plugin table, measured)', () => {
    const tex = mdToLatex('75% & 30% a_b_c 2 > 1 x~y')
    expect(tex).toContain('75\\%')
    expect(tex).toContain('\\&')
    expect(tex).toContain('a\\_b\\_c')
    expect(tex).toContain('2 > 1') // the table has no angle brackets: text stays
    expect(tex).toContain('x\\textasciitilde{}y')
  })
})

describe('the lint (advisory, house canon)', () => {
  it('a clean house source passes', () => {
    const tex = [
      '\\documentclass[11pt,a4paper]{article}',
      '\\usepackage[utf8]{inputenc}',
      '\\usepackage[T1]{fontenc}',
      '\\usepackage{amsmath,amssymb}',
      '\\title{A Method}',
      '\\begin{document}',
      '\\maketitle',
      '\\begin{abstract}',
      'We measure a 12% drop, abs_error 0.03 on 40 runs.',
      '\\end{abstract}',
      '\\end{document}',
    ].join('\n')
    expect(lintTex(tex)).toEqual([])
  })

  it('a doubled document-env, a hype word and non-ASCII are named by rule', () => {
    const tex = [
      '\\begin{document}',
      'A game-changing result.',
      '\\end{document}',
      '\\begin{document}',
    ].join('\n')
    const v = lintTex(tex)
    expect(v.some(x => x.rule === 'document-env')).toBe(true)
    expect(
      v.some(x => x.rule === 'no-hype-vocabulary' && x.hits?.[0].line === 2)
    ).toBe(true)
  })

  it('non-ASCII is flagged (the arXiv canon is ASCII-only; Cyrillic compiles via fontspec)', () => {
    const bare = [
      '\\begin{document}',
      'Текст на русском',
      '\\end{document}',
    ].join('\n')
    expect(lintTex(bare).some(x => x.rule === 'ascii-only')).toBe(true)
    const ascii = [
      '\\begin{document}',
      'Text in Latin',
      '\\end{document}',
    ].join('\n')
    expect(lintTex(ascii).some(x => x.rule === 'ascii-only')).toBe(false)
  })
})

describe('the compile command and the cyrillic loop', () => {
  it('the command is ours: unshare, prlimit, tectonic on our file name', () => {
    const { cmd, args } = commandFor('/tmp/box')
    expect(cmd).toBe('unshare')
    expect(args.slice(0, 2)).toEqual(['-rn', 'prlimit'])
    expect(args.some(a => a.startsWith('--cpu='))).toBe(true)
    expect(args.some(a => a.startsWith('--as='))).toBe(true)
    expect(args.some(a => a.startsWith('--fsize='))).toBe(true)
    const t = args.indexOf('tectonic')
    expect(t).toBeGreaterThan(0)
    expect(args.slice(t)).toEqual([
      'tectonic',
      '-X',
      'compile',
      '/tmp/box/main.tex',
    ])
  })

  it('the font line goes into the preamble', () => {
    const tex =
      '\\usepackage[utf8]{inputenc}\n\\begin{document}x\\end{document}'
    const out = withFont(tex, 'DejaVu Serif')
    expect(out).toContain('\\usepackage{fontspec}')
    expect(out).toContain('\\setmainfont{DejaVu Serif}')
    expect(out.indexOf('fontspec') < out.indexOf('\\begin{document}')).toBe(
      true
    )
  })

  it('cyrillic detection', () => {
    expect(isCyrillic('hello')).toBe(false)
    expect(isCyrillic('статья')).toBe(true)
  })
})

describe('the sandbox result is read, never assumed', () => {
  const tex = '\\documentclass{article}\n\\begin{document}hi\\end{document}'

  it('no tectonic in the image → compiled:false with "not installed", not "compiled"', async () => {
    const exec: Exec = async () => ({
      code: -2,
      stdout: '',
      stderr: '',
      timedOut: false,
      missing: true,
    })
    const r = await compileTex(tex, { exec, who: 'u1' })
    expect(r.compiled).toBe(false)
    expect(r.pdf).toBeNull()
    expect(r.reason).toContain('not installed')
  })

  it('the cyrillic loop: a fontspec failure moves to the next candidate', async () => {
    const seen: string[] = []
    const exec: Exec = async (cmd, args, opts) => {
      if (cmd !== 'unshare')
        return {
          code: 0,
          stdout: 'Pages: 1',
          stderr: '',
          timedOut: false,
          missing: false,
        }
      const src = readFileSync(`${opts.cwd}/main.tex`, 'utf8')
      seen.push(src)
      // DejaVu fails with the fontspec line, PT Serif succeeds
      if (src.includes('setmainfont{DejaVu Serif}'))
        return {
          code: 1,
          stdout: '',
          stderr:
            'Package fontspec Error: The font "DejaVu Serif" cannot be found.',
          timedOut: false,
          missing: false,
        }
      writeFileSync(`${opts.cwd}/main.pdf`, '%PDF-1.4')
      return {
        code: 0,
        stdout: '',
        stderr: '',
        timedOut: false,
        missing: false,
      }
    }
    const cyr =
      '\\usepackage[utf8]{inputenc}\n\\begin{document}статья\\end{document}'
    resetPaperBudgetForTests()
    const r = await compileTex(cyr, { exec, who: 'u2' })
    expect(r.compiled).toBe(true)
    expect(seen.length).toBe(2) // first DejaVu, then the next candidate
    expect(seen[0]).toContain('DejaVu Serif')
    expect(r.mainfont).not.toBe('DejaVu Serif')
    expect(r.pages).toBe(1)
  })

  it('a budget hour of compiles ends the runs; the 21st is refused before the sandbox', async () => {
    resetPaperBudgetForTests()
    const start = 10 * 3_600_000
    let allowed = 0
    for (let i = 0; i < 25; i++) {
      if (allowCompile('u3', start + i * 60_000)) allowed++
    }
    expect(allowed).toBe(20)
    expect(allowCompile('u3', start + 3_700_000)).toBe(true) // next hour
  })
})
