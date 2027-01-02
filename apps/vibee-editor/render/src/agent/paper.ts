/**
 * THE SCIENTIST GETS A DOCUMENT (owner, 2026-12-30, translated: "add a new
 * mode to the chat, UCZENIY: on the right a live preview of the PDF of a
 * LaTeX document, editable by hand and by the agent").
 *
 * One document lives beside the chat with UCZENIY (crew 'scientist',
 * chat-studio.t27 v5). Both hands write the SAME source: the person edits
 * the .tex in the panel (`GET/POST /api/agent/paper`, routes.ts), the agent
 * composes and builds it with the tools below. Each save compiles and puts
 * the PDF on the shelf, so the panel's preview is the compiled truth, never
 * a picture of it.
 *
 * TECTONIC RUNS THE WAY hdl-run.ts runs the engineers' tools. The source is
 * untrusted, so the child is `unshare -rn` (a network namespace with no
 * interfaces) around `prlimit` around `tectonic -X compile`, run as nobody
 * with an EMPTY environment (PATH; HOME the run's own directory;
 * XDG_CACHE_HOME the baked bundle cache), a deadline, bounded output and a
 * per-person hourly budget. The cache matters: tectonic's first compile
 * downloads the TeX bundle (~200 MB), and a sandbox without network cannot,
 * so the image compiles a probe at build time and ships the cache at
 * /opt/tectonic-cache (Dockerfile; paper-tectonic-in-the-image.test.ts).
 * Fonts come from the image too: DejaVu, Liberation, PT Serif -- the
 * Cyrillic loop needs them (measured 2026-12-23, sci-paper-pdf plugin):
 * tectonic is XeTeX, `[T2A]{fontenc}` has no TFM in the bundle, the bundle
 * lmroman ships ZERO Cyrillic glyphs, and local font paths are invisible to
 * it; only fontspec + a system font works, tried in order.
 *
 * The house canon is the t27 skill "Научный PDF (Tectonic)" (id 1): the
 * family preamble of arXiv:2606.05017/2606.09686, the lint below, and the
 * rule that a document is built only when the compiler says so -- `pages`
 * comes from pdfinfo, never from a wish.
 */
import { execFile as execFileCb } from 'node:child_process'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { s3PutBytes, shelfUrlFor } from '../lib/s3-put'
import {
  type Exec,
  type ExecResult,
  giveToSandbox,
  sandboxIds,
} from './hdl-run'
import * as SPEC from '../../../packages/vibee-atoms/src/spec/paper.gen'
import {
  isCyrillic,
  runsOk,
} from '../../../packages/vibee-atoms/src/spec/paper.logic'
import type { AgentTool, ToolContext } from './tools'

/* The sandbox door, restated for tests: the runner is injected, never real. */
export type { Exec, ExecResult }

/* The numbers and the byte rule live in paper.t27; this file runs them. */
export const MAX_TEX_BYTES = SPEC.MAX_TEX_BYTES
export const COMPILE_MS = SPEC.COMPILE_MS
export { isCyrillic }
const MiB = 1024 * 1024
/** The tectonic cache baked into the image (Dockerfile); read-only for nobody. */
export const TECTONIC_CACHE = '/opt/tectonic-cache'
/** Cyrillic candidates, first found wins (measured 2026-12-23, see header). */
export const CYRILLIC_FONTS = [
  'DejaVu Serif',
  'Liberation Serif',
  'PT Serif',
  'Times New Roman',
] as const
/** No hype vocabulary in house papers (the skill's rule 2). */
export const HYPE_WORDS = [
  'breakthrough',
  'revolutionary',
  'groundbreaking',
  'game-changing',
  'paradigm-shifting',
  'world-class',
  'unrivaled',
  'best-in-class',
]
const HYPE_RE = new RegExp(`\\b(${HYPE_WORDS.join('|')})\\b`, 'gi')

/** The family preamble; @@PAPERSIZE@@/@@TITLE@@/@@AUTHOR@@ are filled. */
export const DOC_TEMPLATE = `\\documentclass[11pt,@@PAPERSIZE@@paper]{article}

\\usepackage[utf8]{inputenc}
\\usepackage[T1]{fontenc}
\\usepackage{lmodern}
\\usepackage[@@PAPERSIZE@@paper,margin=2.5cm]{geometry}
\\usepackage{amsmath,amssymb}
\\usepackage{microtype}
\\usepackage{booktabs}
\\usepackage{array,tabularx}
\\usepackage{enumitem}
\\usepackage[hidelinks]{hyperref}
\\usepackage{xcolor}
\\usepackage{listings}

\\title{@@TITLE@@}
\\author{@@AUTHOR@@}
\\date{@@DATE@@}

\\begin{document}
\\maketitle

@@BODY@@

\\end{document}
`

const ESC: Record<string, string> = {
  '\\': '\\textbackslash{}',
  '{': '\\{',
  '}': '\\}',
  $: '\\$',
  '&': '\\&',
  '%': '\\%',
  '#': '\\#',
  _: '\\_',
  '~': '\\textasciitilde{}',
  '^': '\\textasciicircum{}',
}
const esc = (s: string): string => s.replace(/[\\{}$&%#_~^]/g, m => ESC[m])
const escUrl = (u: string): string => u.replace(/[\\{}$%#_~^]/g, m => `\\${m}`)

/** Markdown inline -> LaTeX; math/code/links are protected BEFORE escaping. */
export function inlineToLatex(s: string): string {
  const tokens: string[] = []
  const protect = (latex: string): string => {
    tokens.push(latex)
    return `\u0000${tokens.length - 1}\u0000`
  }
  s = s.replace(/\$[^$]+\$/g, m => protect(m))
  s = s.replace(/`([^`]+)`/g, (_m, c) => protect(`\\texttt{${esc(c)}}`))
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, t, u) =>
    protect(`\\href{${escUrl(u)}}{${esc(t)}}`)
  )
  s = esc(s)
  s = s.replace(/\*\*([^*]+)\*\*/g, '\\textbf{$1}')
  s = s.replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '\\textit{$1}')
  return s.replace(/\u0000(\d+)\u0000/g, (_m, n) => tokens[Number(n)])
}

const MD_RULE = '\\noindent\\makebox[\\linewidth]{\\rule{\\linewidth}{0.4pt}}'

/**
 * markdown-lite -> a LaTeX body: #/##/### headings, paragraphs, -/* and
 * 1. lists, > quotes, ``` verbatim, --- rules, **bold** *italic* `code`
 * [t](u) $math$. Tables and images are not converted; the panel edits
 * real LaTeX by hand anyway. The port of the plugin converter (sci-paper-
 * pdf/__init__.py _md_to_latex), measured against its output 2026-12-30.
 */
export function mdToLatex(md: string): string {
  const lines = md.replace(/\r\n/g, '\n').split('\n')
  const out: string[] = []
  let para: string[] = []
  let buf: string[] = []
  let bufKind: 'itemize' | 'enumerate' | null = null
  let quote: string[] = []
  let code: string[] | null = null
  const flushPara = () => {
    if (para.length) out.push(inlineToLatex(para.join(' ')))
    para = []
  }
  const flushList = () => {
    if (buf.length && bufKind)
      out.push(
        [
          `\\begin{${bufKind}}`,
          ...buf.map(it => '\\item ' + inlineToLatex(it)),
          `\\end{${bufKind}}`,
        ].join('\n')
      )
    buf = []
    bufKind = null
  }
  const flushQuote = () => {
    if (quote.length)
      out.push(
        ['\\begin{quote}', ...quote.map(inlineToLatex), '\\end{quote}'].join(
          '\n'
        )
      )
    quote = []
  }
  const flushAll = () => {
    flushPara()
    flushList()
    flushQuote()
  }
  for (const raw of lines) {
    const stripped = raw.trim()
    if (stripped.startsWith('```')) {
      flushAll()
      if (code === null) code = []
      else {
        out.push(['\\begin{verbatim}', ...code, '\\end{verbatim}'].join('\n'))
        code = null
      }
      continue
    }
    if (code !== null) {
      code.push(raw)
      continue
    }
    const h = stripped.match(/^(#{1,3})\s+(.*)$/)
    if (h) {
      flushAll()
      const sec = ['section', 'subsection', 'subsubsection'][h[1].length - 1]
      out.push(`\\${sec}{${inlineToLatex(h[2])}}`)
      continue
    }
    if (stripped === '---') {
      flushAll()
      out.push(MD_RULE)
      continue
    }
    const li = stripped.match(/^[-*]\s+(.*)$/)
    if (li) {
      flushPara()
      flushQuote()
      if (bufKind !== null && bufKind !== 'itemize') flushList()
      bufKind = 'itemize'
      buf.push(li[1])
      continue
    }
    const ni = stripped.match(/^\d+\.\s+(.*)$/)
    if (ni) {
      flushPara()
      flushQuote()
      if (bufKind !== null && bufKind !== 'enumerate') flushList()
      bufKind = 'enumerate'
      buf.push(ni[1])
      continue
    }
    const q = stripped.match(/^>\s*(.*)$/)
    if (q) {
      flushPara()
      flushList()
      quote.push(q[1])
      continue
    }
    if (!stripped) {
      flushAll()
      continue
    }
    para.push(stripped)
  }
  flushAll()
  if (code !== null)
    out.push(['\\begin{verbatim}', ...code, '\\end{verbatim}'].join('\n'))
  return out.join('\n\n')
}

export interface LintHit {
  line: number
  word: string
}
export interface LintViolation {
  rule: string
  detail: string
  hits?: LintHit[]
}

/** The house lint, ADVISORY here: it reports, the compiler decides. */
export function lintTex(text: string): LintViolation[] {
  const violations: LintViolation[] = []
  if (
    (text.match(/\\begin\{document\}/g)?.length ?? 0) !== 1 ||
    (text.match(/\\end\{document\}/g)?.length ?? 0) !== 1
  )
    violations.push({
      rule: 'document-env',
      detail: '\\begin{document}/\\end{document} must appear exactly once',
    })
  const nonAscii = text
    .split('\n')
    .filter(line => [...line].some(ch => ch.charCodeAt(0) > 127)).length
  if (nonAscii)
    violations.push({
      rule: 'ascii-only',
      detail: `${nonAscii} line(s) with non-ASCII (the house rule binds arXiv submissions; a Cyrillic document compiles via fontspec)`,
    })
  const hits: LintHit[] = []
  for (const [i, line] of text.split('\n').entries()) {
    const body = line.split('%')[0]
    for (const m of body.matchAll(HYPE_RE))
      hits.push({ line: i + 1, word: m[1] })
  }
  if (hits.length)
    violations.push({
      rule: 'no-hype-vocabulary',
      detail: `${hits.length} hype word(s) found`,
      hits: hits.slice(0, 20),
    })
  return violations
}

/* ------------------------------------------------------------------ run */

/** In memory, per person: compiles in the current hour (shape with hdl-run).
 * t27-plumbing: the counter is this process's memory; the rule is runs_ok
 * from paper.t27, applied to what this hour has already counted. */
const runs = new Map<string, { hour: number; n: number }>()
export function resetPaperBudgetForTests(): void {
  runs.clear()
}
// t27-plumbing: the hour window is this host's bookkeeping; the limit rule is runs_ok.
export function allowCompile(who: string, nowMs: number): boolean {
  // t27-plumbing: bookkeeping over the spec rule, not a rule of its own
  const hour = Math.floor(nowMs / 3_600_000)
  const r = runs.get(who)
  if (!r || r.hour !== hour) {
    runs.set(who, { hour, n: 1 })
    return true
  }
  if (!runsOk(r.n, SPEC.PAPER_RUNS_PER_HOUR)) return false
  r.n += 1
  return true
}

/**
 * The command for one compile. Ours, never the request's: `unshare -rn`
 * (no network -- the bundle cache is baked), `prlimit` (CPU 120 s, 1 GiB
 * address space, 64 MiB files), then tectonic on OUR file name. Pure.
 */
export function commandFor(dir: string): { cmd: string; args: string[] } {
  return {
    cmd: 'unshare',
    args: [
      '-rn',
      'prlimit',
      '--cpu=120',
      `--as=${1024 * MiB}`,
      `--fsize=${64 * MiB}`,
      'tectonic',
      '-X',
      'compile',
      join(dir, 'main.tex'),
    ],
  }
}

/** The real runner: empty environment, the cache baked, nobody, deadline. */
export const execPaper: Exec = (cmd, args, opts) =>
  new Promise(resolve => {
    execFileCb(
      cmd,
      args,
      {
        cwd: opts.cwd,
        timeout: opts.timeoutMs,
        maxBuffer: 512 * 1024,
        killSignal: 'SIGKILL',
        env: {
          PATH: process.env.PATH ?? '/usr/local/bin:/usr/bin:/bin',
          HOME: opts.cwd,
          XDG_CACHE_HOME: TECTONIC_CACHE,
        },
        ...(sandboxIds() ?? {}),
      },
      (err, stdout, stderr) => {
        const e = err as
          | (NodeJS.ErrnoException & { killed?: boolean; code?: unknown })
          | null
        resolve({
          code: e ? (typeof e.code === 'number' ? e.code : 1) : 0,
          stdout: String(stdout ?? ''),
          stderr: String(stderr ?? ''),
          timedOut: Boolean(e?.killed),
          missing: e?.code === 'ENOENT',
        })
      }
    )
  })

const clip = (s: string, n = SPEC.LOG_TAIL_CHARS): string =>
  s.length > n ? `${s.slice(-n)}\n… (${s.length - n} more chars)` : s

/**
 * Cyrillic needs fontspec (header: the measured XeTeX facts). The font line
 * is appended to the preamble; each candidate in turn, retried while the
 * log says the font "cannot be found" (the fontspec failure line, measured
 * on the t27 server 2026-12-24 with DejaVu as the answer).
 */
export function withFont(tex: string, font: string): string {
  const line = `\\usepackage{fontspec}\n\\setmainfont{${font}}\n`
  return tex.replace(
    '\\usepackage[utf8]{inputenc}',
    `\\usepackage[utf8]{inputenc}\n${line}`
  )
}

export interface CompiledDoc {
  compiled: boolean
  pages: number
  pdf: Buffer | null
  mainfont: string | null
  logTail: string
  reason?: string
}

/**
 * One document through the sandbox. Latin text: the preamble as written.
 * Cyrillic: the candidate loop. `pages` is pdfinfo's line, read back off
 * the produced file; a compile nobody ran is `compiled: false`, exactly
 * the hdl-run rule the engineers keep.
 */
export async function compileTex(
  tex: string,
  deps: { exec?: Exec; now?: () => number; who?: string } = {}
): Promise<CompiledDoc> {
  if (Buffer.byteLength(tex) > MAX_TEX_BYTES)
    return {
      compiled: false,
      pages: 0,
      pdf: null,
      mainfont: null,
      logTail: '',
      reason: `the source is over ${MAX_TEX_BYTES} bytes`,
    }
  const who = deps.who ?? ''
  if (who && !allowCompile(who, (deps.now ?? Date.now)()))
    return {
      compiled: false,
      pages: 0,
      pdf: null,
      mainfont: null,
      logTail: '',
      reason: `${SPEC.PAPER_RUNS_PER_HOUR} compiles an hour per person -- try later`,
    }
  const exec = deps.exec ?? execPaper
  const dir = await mkdtemp(join(tmpdir(), 'paper-'))
  try {
    await giveToSandbox([dir])
    const cyrillic = isCyrillic(tex)
    const fonts: (string | null)[] = cyrillic ? [...CYRILLIC_FONTS] : [null]
    let last = ''
    for (const font of fonts) {
      const file = font === null ? tex : withFont(tex, font)
      await writeFile(join(dir, 'main.tex'), file)
      await giveToSandbox([join(dir, 'main.tex')])
      const step = commandFor(dir)
      const r = await exec(step.cmd, step.args, {
        cwd: dir,
        timeoutMs: COMPILE_MS,
      })
      const log = `${r.stdout}\n${r.stderr}`.trim()
      if (r.missing)
        return {
          compiled: false,
          pages: 0,
          pdf: null,
          mainfont: null,
          logTail: '',
          reason:
            'tectonic is not installed in the image (Dockerfile) -- this is "не запускалось", not a failed build',
        }
      if (r.code === 0) {
        let pdf: Buffer
        try {
          pdf = await readFile(join(dir, 'main.pdf'))
        } catch {
          return {
            compiled: false,
            pages: 0,
            pdf: null,
            mainfont: font,
            logTail: clip(log),
            reason: 'tectonic exited 0 but wrote no main.pdf',
          }
        }
        const info = await exec('pdfinfo', [join(dir, 'main.pdf')], {
          cwd: dir,
          timeoutMs: 10_000,
        })
        const pages = Number(
          (info.stdout.match(/^Pages:\s+(\d+)\s*$/m) ?? [])[1] ?? '0'
        )
        return {
          compiled: true,
          pages: pages > 0 ? pages : 0,
          pdf,
          mainfont: font,
          logTail: clip(log),
        }
      }
      last = log
      if (font === null || !/cannot be found/i.test(log)) break
    }
    return {
      compiled: false,
      pages: 0,
      pdf: null,
      mainfont: cyrillic ? CYRILLIC_FONTS.join(' | ') : null,
      logTail: clip(last),
      reason: 'the compiler exited non-zero',
    }
  } finally {
    /* The temp dir holds the agent's .tex and the produced PDF; rm next. */
    await exec('rm', ['-rf', dir], { cwd: tmpdir(), timeoutMs: 10_000 }).catch(
      () => undefined
    )
  }
}

/** The shelf name for one document's build: a stable prefix, a fresh rev. */
export const pdfKeyFor = (who: string, thread: string, rev: number): string =>
  `paper/${who}/${encodeURIComponent(thread)}/r${rev}.pdf`

export type UploadPdf = (
  bytes: Buffer,
  filename: string
) => Promise<{ key: string; url: string }>

export const uploadPdfDefault: UploadPdf = (bytes, filename) =>
  s3PutBytes(bytes, filename, 'application/pdf')

/* --------------------------------------------------------------- store */

interface PaperRow {
  telegram_id: string
  thread: string
  rev: number
  tex: string
  pdf_key: string | null
  pdf_url: string | null
  pages: number
  compiled: boolean
  mainfont: string | null
  lint: string
}

let tableReady = false
async function ensurePaperTable(q: {
  query: (sql: string, params?: unknown[]) => Promise<{ rows: any[] }>
}): Promise<void> {
  if (tableReady) return
  await q.query(`CREATE TABLE IF NOT EXISTS chat_paper (
    telegram_id text NOT NULL,
    thread text NOT NULL,
    rev integer NOT NULL DEFAULT 1,
    tex text NOT NULL,
    pdf_key text,
    pdf_url text,
    pages integer NOT NULL DEFAULT 0,
    compiled boolean NOT NULL DEFAULT false,
    mainfont text,
    lint jsonb NOT NULL DEFAULT '[]'::jsonb,
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (telegram_id, thread)
  )`)
  tableReady = true
}
export function resetPaperTableForTests(): void {
  tableReady = false
}

export interface PaperDoc {
  rev: number
  tex: string
  pdfUrl: string | null
  pages: number
  compiled: boolean
  mainfont: string | null
  lint: LintViolation[]
  updatedAt?: string
}

/** The document as the panel reads it; null when it has none. */
export async function readPaperDoc(
  q: { query: (sql: string, params?: unknown[]) => Promise<{ rows: any[] }> },
  who: string,
  thread: string
): Promise<PaperDoc | null> {
  await ensurePaperTable(q)
  const { rows } = await q.query(
    `SELECT rev, tex, pdf_url, pages, compiled, mainfont,
            COALESCE(lint, '[]'::jsonb) AS lint, updated_at::text AS updated_at
       FROM chat_paper WHERE telegram_id = $1 AND thread = $2`,
    [who, thread]
  )
  const r = rows[0] as Partial<PaperRow & { updated_at: string }> | undefined
  if (!r) return null
  return {
    rev: Number(r.rev ?? 0),
    tex: String(r.tex ?? ''),
    pdfUrl: r.pdf_url ? String(r.pdf_url) : null,
    pages: Number(r.pages ?? 0),
    compiled: r.compiled === true,
    mainfont: r.mainfont ? String(r.mainfont) : null,
    lint: Array.isArray(r.lint) ? (r.lint as LintViolation[]) : [],
    updatedAt: r.updated_at,
  }
}

export interface SaveResult extends PaperDoc {
  reason?: string
  logTail?: string
}

/**
 * One hand writes: save the source, compile it, put the PDF on the shelf.
 * The lint is advisory (the panel lists it); a failed compile KEEPS the
 * source and says so with the log tail -- a lost edit is the worst outcome.
 */
export async function saveAndBuildPaper(
  q: { query: (sql: string, params?: unknown[]) => Promise<{ rows: any[] }> },
  who: string,
  thread: string,
  tex: string,
  deps: {
    exec?: Exec
    upload?: UploadPdf
    now?: () => number
    who?: string
  } = {}
): Promise<SaveResult> {
  await ensurePaperTable(q)
  const lint = lintTex(tex)
  const { rows } = await q.query(
    `SELECT rev FROM chat_paper WHERE telegram_id = $1 AND thread = $2`,
    [who, thread]
  )
  const rev = Number((rows[0] as { rev?: number })?.rev ?? 0) + 1
  const built = await compileTex(tex, {
    exec: deps.exec,
    now: deps.now,
    who,
  })
  let pdfKey: string | null = null
  let pdfUrl: string | null = null
  if (built.compiled && built.pdf) {
    const upload = deps.upload ?? uploadPdfDefault
    const put = await upload(
      built.pdf,
      `paper-r${rev}-${thread.replace(/[^a-z0-9_-]/gi, '').slice(0, 24)}.pdf`
    )
    pdfKey = put.key
    pdfUrl = shelfUrlFor(put.key)
  }
  await q.query(
    `INSERT INTO chat_paper (telegram_id, thread, rev, tex, pdf_key, pdf_url,
       pages, compiled, mainfont, lint)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb)
     ON CONFLICT (telegram_id, thread) DO UPDATE SET
       rev = $3, tex = $4, pdf_key = COALESCE($5, chat_paper.pdf_key),
       pdf_url = COALESCE($6, chat_paper.pdf_url),
       pages = $7, compiled = $8, mainfont = $9, lint = $10::jsonb`,
    [
      who,
      thread,
      rev,
      tex,
      pdfKey,
      pdfUrl,
      built.pages,
      built.compiled,
      built.mainfont,
      JSON.stringify(lint),
    ]
  )
  return {
    rev,
    tex,
    pdfUrl,
    pages: built.pages,
    compiled: built.compiled,
    mainfont: built.mainfont,
    lint,
    reason: built.reason,
    logTail: built.logTail,
  }
}

/* ---------------------------------------------------------------- tools */

const fillTemplate = (
  title: string,
  author: string,
  body: string,
  papersize = 'a4'
): string =>
  DOC_TEMPLATE.replace(/@@PAPERSIZE@@/g, papersize)
    .replace('@@TITLE@@', esc(title))
    .replace('@@AUTHOR@@', esc(author))
    .replace('@@DATE@@', '\\today')
    .replace('@@BODY@@', body)

export const PAPER_TOOLS: AgentTool[] = [
  {
    name: 'paper_compose',
    description:
      'Учёный: markdown (format=latex: LaTeX целиком) -> LaTeX по семейной ' +
      'преамбуле -> tectonic -> PDF в панели чата. ДЕФОЛТ для «сделай ' +
      'PDF/статью».',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Заголовок документа' },
        author: { type: 'string', description: 'Автор' },
        content: {
          type: 'string',
          description: "markdown-lite, или LaTeX целиком при format='latex'",
        },
        format: {
          type: 'string',
          enum: ['markdown', 'latex'],
          description: 'По умолчанию markdown',
        },
      },
      required: ['title', 'content'],
    },
    async handler(args, ctx) {
      const who = String(ctx?.telegramId ?? '')
      const thread = String(ctx?.thread ?? '')
      if (!who || !thread)
        return { success: false, error: 'нет чата этого хода' }
      const title = String(args.title ?? 'Без названия')
      const author = String(args.author ?? '')
      const content = String(args.content ?? '')
      const body =
        String(args.format ?? 'markdown') === 'latex'
          ? content
          : mdToLatex(content)
      const tex = fillTemplate(title, author, body)
      const saved = await saveAndBuildPaper(ctx!.pool, who, thread, tex, {
        who,
      })
      return {
        success: saved.compiled,
        rev: saved.rev,
        pages: saved.pages,
        mainfont: saved.mainfont,
        pdf_url: saved.pdfUrl,
        lint: saved.lint,
        log_tail: saved.logTail,
        ...(saved.reason ? { reason: saved.reason } : {}),
      }
    },
  },
  {
    name: 'paper_build',
    description:
      'Учёный: пересобрать документ панели (или tex=). Страницы — из pdfinfo; ' +
      'отказ — success:false с хвостом журнала, правка не теряется.',
    parameters: {
      type: 'object',
      properties: {
        tex: {
          type: 'string',
          description:
            'Необязательно: источник для сборки; по умолчанию — документ панели',
        },
      },
    },
    async handler(args, ctx) {
      const who = String(ctx?.telegramId ?? '')
      const thread = String(ctx?.thread ?? '')
      if (!who || !thread)
        return { success: false, error: 'нет чата этого хода' }
      const given =
        typeof args.tex === 'string' && args.tex ? String(args.tex) : null
      const tex = given ?? (await readPaperDoc(ctx!.pool, who, thread))?.tex
      if (!tex)
        return { success: false, error: 'у этого чата ещё нет документа' } // cyrillic-ok: tool answer copy
      const saved = await saveAndBuildPaper(ctx!.pool, who, thread, tex, {
        who,
      })
      return {
        success: saved.compiled,
        rev: saved.rev,
        pages: saved.pages,
        mainfont: saved.mainfont,
        pdf_url: saved.pdfUrl,
        lint: saved.lint,
        log_tail: saved.logTail,
        ...(saved.reason ? { reason: saved.reason } : {}),
      }
    },
  },
  {
    name: 'paper_check',
    description:
      'Учёный: линт домового канона (document-env ровно по разу, ASCII-only, ' +
      'без hype-слов) по источнику; по умолчанию — документ панели.',
    parameters: {
      type: 'object',
      properties: {
        tex: {
          type: 'string',
          description: 'Источник; по умолчанию — документ панели',
        },
      },
    },
    async handler(args, ctx) {
      const who = String(ctx?.telegramId ?? '')
      const thread = String(ctx?.thread ?? '')
      if (!who || !thread) return { ok: false, error: 'нет чата этого хода' }
      const given =
        typeof args.tex === 'string' && args.tex ? String(args.tex) : null
      const tex = given ?? (await readPaperDoc(ctx!.pool, who, thread))?.tex
      if (!tex) return { ok: false, error: 'у этого чата ещё нет документа' }
      const violations = lintTex(tex)
      return { ok: violations.length === 0, violations }
    },
  },
  {
    name: 'paper_template',
    description:
      'Учёный: скелет статьи по семейной преамбуле (arXiv:2606.05017): title, ' +
      'abstract, Method, Results, Conclusion.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        author: { type: 'string' },
        papersize: { type: 'string', enum: ['a4', 'letter'] },
      },
      required: ['title'],
    },
    async handler(args) {
      const title = String(args.title ?? 'Без названия')
      const author = String(args.author ?? '')
      const body = [
        '\\begin{abstract}',
        'TODO: 150–250 слов, без hype-слов.',
        '\\end{abstract}',
        '\\section{Introduction}',
        'TODO: related work и вклад списком.',
        '\\section{Method}',
        'TODO: воспроизводимо; якорь серии $\\\\phi^2 + 1/\\\\phi^2 = 3$ с меткой [Verified], где релевантно.',
        '\\section{Results}',
        'TODO: таблицы booktabs (toprule/midrule/bottomrule), метрики с abs_error.',
        '\\section{Discussion}',
        'TODO: ограничения честно.',
        '\\section{Conclusion}',
        'TODO.',
      ].join('\n\n')
      return {
        tex: fillTemplate(title, author, body, String(args.papersize ?? 'a4')),
      }
    },
  },
]
