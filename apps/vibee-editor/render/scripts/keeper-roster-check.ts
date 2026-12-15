import { createServer, type Server } from 'node:http'
import { handleAgentHistory } from '../src/agent/routes'

/**
 * HTTP gate check: the real /api/agent/history handler with two verified ids
 * (owner keeper and a normal user). It exercises threadFor -> availableAgent.
 * Identity is injected here only because this is a local harness; production
 * still resolves it from Telegram initData/session/agent key.
 */
process.env.OWNER_TELEGRAM_ID = '1'
delete process.env.HIVE_KEEPERS

const makeServer = (id: string): Server => {
  const getPool = () => ({
    query: async (_q: string, _p: unknown[] = []) => ({
      rows: [] as unknown[],
    }),
  })
  return createServer((req, res) => {
    if (
      req.method === 'GET' &&
      (req.url || '').startsWith('/api/agent/history')
    ) {
      void handleAgentHistory(req, res, id, getPool).catch(e => {
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ ok: false, error: String(e) }))
      })
      return
    }
    res.writeHead(404, { 'Content-Type': 'text/plain' })
    res.end('not found')
  })
}

const portOf = (s: Server) => (s.address() as { port: number }).port

const call = async (port: number, agent: string) => {
  const r = await fetch(
    `http://127.0.0.1:${port}/api/agent/history?agent=${encodeURIComponent(agent)}`
  )
  return { status: r.status, body: await r.json() }
}

async function main() {
  const keeper = makeServer('1')
  const other = makeServer('2')
  await new Promise<void>(resolve => {
    keeper.listen(0, '127.0.0.1', () => resolve())
    other.listen(0, '127.0.0.1', () => resolve())
  })
  const kp = portOf(keeper)
  const op = portOf(other)
  const cases: Array<{ who: string; agent: string }> = [
    { who: 'keeper', agent: 'hermes' },
    { who: 'keeper', agent: 'deepseek-harness' },
    { who: 'normal', agent: 'hermes' },
    { who: 'normal', agent: 'deepseek-harness' },
    { who: 'keeper', agent: 'blogger' },
  ]
  for (const c of cases) {
    const port = c.who === 'keeper' ? kp : op
    const result = await call(port, c.agent)
    console.log(JSON.stringify({ who: c.who, agent: c.agent, ...result }))
  }
  await new Promise<void>(resolve => keeper.close(() => resolve()))
  await new Promise<void>(resolve => other.close(() => resolve()))
}

main().catch(e => {
  console.error(e)
  process.exit(1)
})
