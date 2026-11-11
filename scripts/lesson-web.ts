/**
 * THE LESSON PAGE SERVER (local/lab): serves the GENERATED lesson page and
 * grades answers with the real compiler. The page is produced by trinity's
 * widget-pages-from-spec buildTool (the factory's "page" stage) -- never by
 * hand; this server is the road the browser talks to, nothing else.
 *
 *   bun run scripts/lesson-web.ts            (default :8787)
 *   open http://localhost:8787/widgets/lesson-03/
 *
 * POST /api/lesson/grade { lessonNo, source } ->
 *   { ok, said, stderr } -- the same runCompiler verdict the bot chat uses.
 */
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { readFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { runCompiler } from '../src/services/compilerService'
import { LESSONS, lessonByNo } from '../src/handlers/agent/lessons'

const T27B = process.env.T27B_BIN || '/Users/playra/t27/target/release/t27b'
process.env.T27B_BIN = T27B
const STATIC_ROOT =
  process.env.LESSON_WEB_ROOT || path.join(process.cwd(), 'public', 'widgets')
const PORT = Number(process.env.LESSON_WEB_PORT || 8787)

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.t27': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
}

async function grade(body: unknown) {
  const b = body as { lessonNo?: number; source?: string }
  const lesson = lessonByNo(Number(b.lessonNo))
  if (!lesson || typeof b.source !== 'string' || !b.source.trim()) {
    return {
      status: 400,
      json: { ok: false, said: 'Нужны lessonNo и source (код решения .t27).' },
    }
  }
  const { mkdtemp, writeFile } = await import('node:fs/promises')
  const dir = await mkdtemp(path.join(tmpdir(), 't27-web-'))
  const file = path.join(dir, 'answer.t27')
  await writeFile(file, b.source, 'utf8')
  const r = await runCompiler(file, { compiler: 't27b', args: ['test'] })
  const said = r.ok
    ? `Зачёт: урок ${lesson.no} пройден (t27b, ${r.code}).`
    : `Урок ${lesson.no}: пока нет. ${r.said}`
  return {
    status: 200,
    json: { ok: r.ok, said, stderr: r.stderr, stdout: r.stdout },
  }
}

createServer(async (req, res) => {
  if (req.method === 'POST' && req.url === '/api/lesson/grade') {
    let data = ''
    for await (const chunk of req) data += chunk
    try {
      const out = await grade(JSON.parse(data || '{}'))
      res.writeHead(out.status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(out.json))
    } catch (e) {
      res.writeHead(400).end(
        JSON.stringify({
          ok: false,
          said: 'Плохой запрос.',
          error: String(e),
        })
      )
    }
    return
  }
  const url = (req.url || '/').split('?')[0]
  if (url === '/favicon.svg') {
    const f = path.join(STATIC_ROOT, 'favicon.svg')
    if (existsSync(f)) {
      res.writeHead(200, { 'Content-Type': 'image/svg+xml' })
      res.end(readFileSync(f))
      return
    }
  }
  const rel = url === '/' ? '/widgets/lesson-03/' : url
  if (!rel.startsWith('/widgets/')) {
    res.writeHead(404).end('not found')
    return
  }
  let file = path.join(
    STATIC_ROOT,
    path.normalize(decodeURIComponent(rel)).replace(/^[/\\]widgets[/\\]/, '')
  )
  if (!file.startsWith(STATIC_ROOT)) {
    res.writeHead(403).end()
    return
  }
  if (rel.endsWith('/') && existsSync(path.join(file, 'index.html')))
    file = path.join(file, 'index.html')
  if (!existsSync(file)) {
    res.writeHead(404).end('not found')
    return
  }
  res.writeHead(200, {
    'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream',
  })
  res.end(readFileSync(file))
}).listen(PORT, () => {
  console.log(
    `lesson-web: http://localhost:${PORT}/widgets/lesson-03/ (t27b: ${T27B}; lessons: ${LESSONS.map(l => l.no).join(',')})`
  )
})
