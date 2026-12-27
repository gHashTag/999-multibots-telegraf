// A GitHub of our own for tests: the device flow, repositories, issues, pull requests, checks. It keeps the rules of
// the real one that matter here: the pace of polling, a code used once, the sha of a merge.
import { createServer } from 'node:http'
export async function fakeHub({ checks = [], bare } = {}) {
  const hub = {
    issues: new Map(),
    pulls: [],
    log: [],
    approved: false,
    denied: false,
    slow: 0,
    checks,
    revoked: false,
    merged: null,
    moved: false,
  }
  const s = createServer(async (q, r) => {
    let b = ''
    for await (const d of q) b += d
    b = b ? JSON.parse(b) : {}
    const url = new URL(q.url, 'http://x'),
      p = url.pathname,
      send = (v, c = 200) => {
        r.writeHead(c, { 'Content-Type': 'application/json' })
        r.end(c === 204 ? '' : JSON.stringify(v))
      }
    hub.log.push(`${q.method} ${p}`)
    if (p === '/login/device/code')
      return send(
        b.client_id
          ? {
              device_code: 'dev1',
              user_code: 'WDJB-MJHT',
              verification_uri: `${hub.url}/login/device`,
              expires_in: 900,
              interval: 1,
            }
          : { error: 'incorrect_client_credentials' }
      )
    if (p === '/login/oauth/access_token') {
      if (
        b.device_code !== 'dev1' ||
        b.grant_type !== 'urn:ietf:params:oauth:grant-type:device_code'
      )
        return send({ error: 'incorrect_device_code' })
      if (hub.denied) return send({ error: 'access_denied' })
      if (hub.slow) {
        hub.slow--
        return send({ error: 'slow_down', interval: 2 })
      }
      return send(
        hub.approved
          ? { access_token: 'tok-secret-1', token_type: 'bearer' }
          : { error: 'authorization_pending' }
      )
    }
    if (hub.revoked || q.headers.authorization !== 'Bearer tok-secret-1')
      return send({ message: 'Bad credentials' }, 401)
    if (p === '/user')
      return send({
        login: 'octo',
        avatar_url: 'https://avatars.githubusercontent.com/u/1',
      })
    const mine = {
      full_name: 'octo/app',
      private: true,
      default_branch: 'main',
      permissions: { push: true },
    }
    if (p === '/user/repos')
      return send([
        mine,
        { ...mine, full_name: 'other/lib', permissions: { push: false } },
      ])
    if (p === '/repos/octo/app') return send(mine)
    if (p === '/repos/other/lib')
      return send({
        ...mine,
        full_name: 'other/lib',
        permissions: { push: false },
      })
    if (p === '/repos/octo/app/issues') {
      const number = hub.issues.size + 1
      hub.issues.set(number, { ...b, state: 'open' })
      return send({ number }, 201)
    }
    const i = /issues\/(\d+)$/.exec(p)
    if (i) {
      Object.assign(hub.issues.get(Number(i[1])), b)
      return send({})
    }
    if (p === '/repos/octo/app/pulls') {
      hub.pulls.push(b)
      return send(
        { number: 7, html_url: 'https://github.com/octo/app/pull/7' },
        201
      )
    }
    if (p === '/repos/octo/app/pulls/7')
      return send({ merged: Boolean(hub.merged), head: { sha: 'abc' } })
    if (p.endsWith('/check-runs'))
      return send({ total_count: hub.checks.length, check_runs: hub.checks })
    if (p.endsWith('/status')) return send({ statuses: [] })
    if (p.endsWith('/merge')) {
      if (hub.moved || b.sha !== 'abc')
        return send({ message: 'Head branch was modified' }, 409)
      hub.merged = b
      return send({ merged: true })
    }
    send({ message: 'Not Found' }, 404)
  })
  await new Promise(ok => s.listen(0, '127.0.0.1', ok))
  hub.url = `http://127.0.0.1:${s.address().port}`
  hub.options = { web: hub.url, api: hub.url, remote: () => bare }
  hub.close = () => {
    s.close()
    s.closeAllConnections()
  }
  return hub
}
