import { createServer } from 'node:http'
import { handleAgentHistory } from '../src/agent/routes'

/**
 * Local gate harness for the keeper/roster check. It bypasses Telegram auth
 * only to pass the already-verified id directly; the production route still
 * resolves identity from initData/session/agent key. It exercises the real
 * handleAgentHistory -> threadFor -> availableAgent path.
 */
const id = process.env.KEEPER_ID ?? ''
const port = Number(process.env.PORT ?? 0)
const getPool = () => ({
  query: async (_q: string, _p: unknown[] = []) => ({ rows: [] as unknown[] }),
})

createServer((req, res) => {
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
}).listen(port, '127.0.0.1', () => {
  console.log(`listening on ${port} as ${id}`)
})
