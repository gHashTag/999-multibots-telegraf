/** tri live against a server of this test: the new file, the old one, an error and silence. */
import { afterAll, beforeAll, expect, it } from 'vitest'
import { spawn } from 'child_process'
import { createServer, type Server } from 'http'
import type { AddressInfo } from 'net'
import path from 'path'

let server: Server
let base = ''
const asked: string[] = []
beforeAll(async () => {
  server = createServer((q, r) => {
    asked.push(q.url!)
    if (q.url!.startsWith('/broken')) r.statusCode = 500
    r.end(q.url!.startsWith('/old') ? 'release-1111' : 'release-2222')
  })
  await new Promise<void>(d => server.listen(0, '127.0.0.1', d))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
afterAll(() => void server.close())
const live = (...a: string[]) =>
  new Promise<number | null>(done =>
    spawn('bash', [
      path.resolve(__dirname, '../bin/helpers/live-mark.sh'),
      path.resolve(__dirname, '..'),
      ...a,
      '--once',
    ]).on('close', done)
  )

it('says yes only about this release', async () => {
  expect(await live(`${base}/new`, 'release-2222')).toBe(0)
  expect(await live(`${base}/old`, 'release-2222')).toBe(1)
  expect(await live(`${base}/broken`, 'release-2222')).toBe(1)
  expect(await live('http://127.0.0.1:9/', 'release-2222')).toBe(1)
  expect(await live(`${base}/new`, 'rel')).toBe(2)
  expect(asked[0]).toMatch(/live=\d+/)
}, 30_000)
