// A person's own GitHub: he signs in there with a code (device flow), no password and no key pass through us.
// The token lies encrypted; the browser never gets it. Publishing happens only by the owner's press (server.mjs).
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { LAW } from './spec.mjs'
import { Refused } from './store.mjs'
import { cleanEnv, exec } from './git.mjs'
import { secret } from './desk.mjs'

const no = t => {
  throw new Refused(t)
}

export function createGithub(
  { store, dir, config, repo: folder },
  {
    fetch: go = fetch,
    web = config.github.web ?? 'https://github.com',
    api = config.github.api ?? 'https://api.github.com',
    remote = r => config.github.remote ?? `${web}/${r}.git`,
    user = 'owner',
  } = {}
) {
  const key = Buffer.from(secret(dir, 'github.key'), 'hex'),
    K = `github:${user}`
  const client = process.env.T27_GITHUB_CLIENT_ID || config.github.clientId
  const seal = text => {
    const iv = randomBytes(12),
      c = createCipheriv('aes-256-gcm', key, iv)
    c.setAAD(Buffer.from(K))
    const b = Buffer.concat([c.update(text, 'utf8'), c.final()])
    return Buffer.concat([iv, c.getAuthTag(), b]).toString('base64')
  }
  const open = text => {
    const b = Buffer.from(text, 'base64'),
      d = createDecipheriv('aes-256-gcm', key, b.subarray(0, 12))
    d.setAAD(Buffer.from(K))
    d.setAuthTag(b.subarray(12, 28))
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8')
  }
  const me = () => store.get(K)
  const linked = () => {
    const m = me()
    return m?.token ? m : no('GitHub is not connected')
  }
  const chosen = () => {
    const m = linked()
    return m.repo ? m : no('choose a repository first')
  }

  async function form(path, body) {
    const r = await go(`${web}${path}`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    })
    if (!r.ok) no(`GitHub answered ${r.status}`)
    return r.json()
  }
  async function call(method, path, body, token = open(linked().token)) {
    const r = await go(`${api}${path}`, {
      method,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 't27-crew',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    })
    if (r.status === 401) {
      store.del(K)
      no('GitHub took the access back: connect again')
    }
    const said = r.status === 204 ? null : await r.json().catch(() => null)
    if (!r.ok) no(`GitHub ${r.status}: ${said?.message ?? 'no words'}`)
    return said
  }

  const words = t => {
    const e = t.evidence ?? {}
    return [
      `## GOAL\n${t.brief}`,
      `## SCOPE\n${t.paths.map(p => `- \`${p}\``).join('\n') || 'read only'}`,
      `## ACCEPTANCE\n${t.checks.map(c => `- \`${config.checks[c]?.join(' ') ?? c}\``).join('\n') || 'an answer'}`,
      `## STATUS\n**${t.state}**, attempt ${t.attempt}, agent ${t.worker ?? t.agent}\n${e.commit ? `Commit \`${e.commit.slice(0, 12)}\` on \`${LAW.INTEGRATION}\`: ${e.files.map(f => `\`${f}\``).join(', ')}\n${e.checks.map(c => `- \`${c.cmd}\` exit ${c.exit}, ${c.ms} ms`).join('\n')}` : ''}`,
      `<!-- t27-crew:${t.id} -->`,
    ].join('\n\n')
  }

  return {
    status: () => {
      const m = me()
      return {
        ready: Boolean(client),
        login: m?.login ?? null,
        avatar: m?.avatar ?? null,
        repo: m?.repo ?? null,
        pr: m?.pr ?? null,
        code:
          m?.device && m.device.until > Date.now()
            ? { code: m.device.code, url: m.device.url }
            : null,
      }
    },
    async start() {
      if (!client)
        no(
          'No GitHub App yet: put its client id into crew.json (github.clientId) or T27_GITHUB_CLIENT_ID'
        )
      const d = await form('/login/device/code', {
        client_id: client,
        scope: LAW.GITHUB_SCOPE,
      })
      if (!d.device_code)
        no(`GitHub: ${d.error_description ?? d.error ?? 'no code'}`)
      if (new URL(d.verification_uri).origin !== new URL(web).origin)
        no('GitHub sent a strange address')
      store.set(K, {
        ...me(),
        device: {
          secret: seal(d.device_code),
          code: d.user_code,
          url: d.verification_uri,
          every: d.interval ?? 5,
          next: 0,
          until: Date.now() + d.expires_in * 1000,
        },
      })
      return {
        code: d.user_code,
        url: d.verification_uri,
        every: d.interval ?? 5,
      }
    },
    async poll() {
      const m = me(),
        d = m?.device
      if (!d) return { state: m?.token ? 'connected' : 'none' }
      if (d.until < Date.now()) {
        store.set(K, { ...m, device: undefined })
        return { state: 'expired' }
      }
      if (Date.now() < d.next) return { state: 'pending', every: d.every }
      const r = await form('/login/oauth/access_token', {
        client_id: client,
        device_code: open(d.secret),
        grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
      })
      if (r.error === 'authorization_pending' || r.error === 'slow_down') {
        const every =
          r.error === 'slow_down' ? (r.interval ?? d.every + 5) : d.every
        store.set(K, {
          ...m,
          device: { ...d, every, next: Date.now() + every * 1000 },
        })
        return { state: 'pending', every }
      }
      if (!r.access_token) {
        store.set(K, { ...m, device: undefined })
        return { state: r.error === 'access_denied' ? 'denied' : 'expired' }
      }
      const who = await call('GET', '/user', null, r.access_token)
      store.set(K, {
        token: seal(r.access_token),
        login: who.login,
        avatar: who.avatar_url,
      })
      store.say('github', `connected: ${who.login}`, { by: 'owner' })
      return { state: 'connected', login: who.login }
    },
    disconnect() {
      store.del(K)
      store.say('github', 'disconnected', { by: 'owner' })
    },
    async repos() {
      return (
        await call(
          'GET',
          '/user/repos?sort=pushed&per_page=100&affiliation=owner,collaborator,organization_member'
        )
      ).map(r => ({
        name: r.full_name,
        private: r.private,
        push: r.permissions?.push === true,
        branch: r.default_branch,
      }))
    },
    async choose(name) {
      if (!/^(?!\.+\/)[\w.-]+\/(?!\.+$)[\w.-]+$/.test(name ?? ''))
        no('owner/name')
      const r = await call('GET', `/repos/${name}`)
      if (!r.permissions?.push) no(`${name}: you may not write there`)
      store.set(K, {
        ...linked(),
        repo: r.full_name,
        branch: r.default_branch,
        pr: null,
      })
      return r.full_name
    },
    /** One issue for one task, written again as the task goes on, closed when it is done. */
    async issues() {
      const { repo } = chosen(),
        out = { made: 0, updated: 0 }
      for (const t of store.tasks()) {
        const body = { title: `[crew ${t.id}] ${t.title}`, body: words(t) }
        let n = t.issue
        if (!n) {
          n = (await call('POST', `/repos/${repo}/issues`, body)).number
          store.setIssue(t.id, n)
          out.made++
        } else out.updated++
        if (t.issue || t.state === 'done' || t.state === 'stopped')
          await call('PATCH', `/repos/${repo}/issues/${n}`, {
            ...body,
            ...(t.state === 'done'
              ? { state: 'closed', state_reason: 'completed' }
              : t.state === 'stopped'
                ? { state: 'closed', state_reason: 'not_planned' }
                : { state: 'open' }),
          })
      }
      store.say(
        'github',
        `issues of ${repo}: ${out.made} new, ${out.updated} updated`,
        { by: 'owner' }
      )
      return out
    },
    /** Sends the green branch, never by force, and opens a pull request. The main branch is not touched. */
    async pull() {
      const m = chosen(),
        ask = join(dir, 'askpass.sh')
      const sha = (
        await exec('git', ['rev-parse', `refs/heads/${LAW.INTEGRATION}`], {
          cwd: folder,
        })
      ).out.trim()
      if (!/^[0-9a-f]{40,64}$/.test(sha)) no('nothing is green yet')
      const branch = `crew/${sha.slice(0, 10)}`
      writeFileSync(
        ask,
        '#!/bin/sh\ncase "$1" in Username*) echo x-access-token;; *) printf "%s\\n" "$T27_TOKEN";; esac\n',
        { mode: 0o700 }
      )
      const p = await exec(
        'git',
        [
          '-c',
          'credential.helper=',
          'push',
          remote(m.repo),
          `${sha}:refs/heads/${branch}`,
        ],
        {
          cwd: folder,
          env: cleanEnv({ GIT_ASKPASS: ask, T27_TOKEN: open(m.token) }),
        }
      )
      if (p.code) no(`push: ${p.err.trim().slice(-400)}`)
      const done = store
        .tasks()
        .filter(t => t.state === 'done' && t.evidence?.commit)
      const r = await call('POST', `/repos/${m.repo}/pulls`, {
        title: `crew: ${done.length} tasks`,
        head: branch,
        base: m.branch,
        body:
          done
            .map(t => `- ${t.title}${t.issue ? `. Closes #${t.issue}` : ''}`)
            .join('\n') || 'crew',
      })
      store.set(K, { ...me(), pr: { number: r.number, url: r.html_url } })
      store.say('github', `pull request #${r.number} in ${m.repo}`, {
        by: 'owner',
      })
      return { number: r.number, url: r.html_url }
    },
    async merge() {
      const m = chosen()
      if (!m.pr) no('no pull request yet')
      const p = await call('GET', `/repos/${m.repo}/pulls/${m.pr.number}`)
      if (p.merged) return { state: 'merged' }
      const [runs, old] = await Promise.all([
        call(
          'GET',
          `/repos/${m.repo}/commits/${p.head.sha}/check-runs?per_page=100`
        ),
        call('GET', `/repos/${m.repo}/commits/${p.head.sha}/status`),
      ])
      const all = [
        ...runs.check_runs.map(c => ({
          name: c.name,
          s:
            c.status !== 'completed'
              ? 'pending'
              : c.conclusion === 'success'
                ? 'green'
                : ['neutral', 'skipped'].includes(c.conclusion)
                  ? 'silent'
                  : 'red',
        })),
        ...old.statuses.map(c => ({
          name: c.context,
          s:
            c.state === 'success'
              ? 'green'
              : c.state === 'pending'
                ? 'pending'
                : 'red',
        })),
      ]
      if (runs.total_count > runs.check_runs.length)
        no('more checks than one page holds: merge on GitHub')
      for (const s of ['red', 'pending'])
        if (all.some(c => c.s === s))
          return {
            state: s,
            checks: all.filter(c => c.s === s).map(c => c.name),
          }
      // A skipped check proves nothing.
      if (LAW.MERGE_NEEDS_CHECKS && !all.some(c => c.s === 'green'))
        return { state: 'no_checks' }
      // The very commit that was looked at: a later push makes GitHub refuse.
      await call('PUT', `/repos/${m.repo}/pulls/${m.pr.number}/merge`, {
        sha: p.head.sha,
        merge_method: 'merge',
      })
      store.say('github', `merged #${m.pr.number}`, { by: 'owner' })
      return { state: 'merged' }
    },
  }
}
