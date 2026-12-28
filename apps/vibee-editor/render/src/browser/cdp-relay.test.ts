import { afterEach, describe, expect, it } from 'vitest'
import { closeRelay, openRelay, relayPortOf } from './cdp-relay'
import { connect } from 'node:net'
import { dockerDriver } from './pod-driver'

const say = (address: string, words: string): Promise<string> =>
  new Promise((resolve, reject) => {
    const [host, port] = address.split(':')
    const s = connect(Number(port), host, () => s.write(words))
    s.once('data', d => {
      s.destroy()
      resolve(String(d))
    })
    s.once('error', reject)
  })

const echo = () => ({ command: 'cat', args: [] })

describe('the relay to a pod', () => {
  afterEach(() => ['browser-a', 'browser-b'].forEach(closeRelay))

  it('carries the bytes both ways, on our own loopback', async () => {
    const at = await openRelay('browser-a', echo)
    expect(at).toBe(`127.0.0.1:${relayPortOf('browser-a')}`)
    expect(await say(at, 'hello')).toBe('hello')
    expect(await say(at, 'again')).toBe('again')
  })

  it('gives a pod the same address after a restart, and is opened once', async () => {
    const first = await openRelay('browser-b', echo)
    expect(await openRelay('browser-b', echo)).toBe(first)
    closeRelay('browser-b')
    expect(await openRelay('browser-b', echo)).toBe(first)
  })

  it('a closed relay answers nobody', async () => {
    const at = await openRelay('browser-a', echo)
    closeRelay('browser-a')
    await expect(say(at, 'x')).rejects.toThrow()
  })
})

describe('a pod started by a broker in a container', () => {
  const started = async (reachHost?: string, own = false) => {
    const calls: string[][] = []
    let asked = 0
    const relays: string[] = []
    const driver = dockerDriver({
      reachHost,
      own,
      answers: async () => ++asked > 2,
      relay: async (...said) => (relays.push(said.join()), '127.0.0.1:42001'),
      exec: async (_, args) => {
        calls.push(args)
        if (args[0] === 'ps') return { stdout: 'browser-old\nother\n' }
        return {
          stdout: args[2] === '8080' ? '0.0.0.0:32771' : '127.0.0.1:32772',
        }
      },
    })
    const pod = await driver.start({
      sessionId: 's',
      profileId: 'p',
      viewToken: 'v',
      adminToken: 'a',
    } as never)
    return { calls, relays, pod, asked }
  }

  it('is reached through the relay and publishes no debugging port', async () => {
    const { calls, relays, pod } = await started('172.17.0.1')
    const run = calls.find(a => a[0] === 'run')!
    expect(run).toContain('172.17.0.1:0:8080')
    expect(run.join(' ')).not.toContain(':9223')
    expect(pod.endpoint).toBe('172.17.0.1:32771')
    expect(pod.cdpEndpoint).toBe('127.0.0.1:42001')
    expect(relays).toEqual(['browser-old', 'browser-s'])
  })

  it('without a container around the broker stays as it was', async () => {
    const { calls, relays, pod } = await started()
    const run = calls.find(a => a[0] === 'run')!
    expect(run).toContain('127.0.0.1:0:9223')
    expect(pod.cdpEndpoint).toBe('127.0.0.1:32772')
    expect(relays).toEqual([])
  })

  it('our own browser: no media port, no rights, the same logins', async () => {
    const { calls, pod, asked } = await started('172.17.0.1', true)
    expect(asked).toBe(3)
    const run = calls.find(a => a[0] === 'run')!
    expect(run.at(-1)).toBe('t27b-browser:local')
    expect(run.filter(a => a === '-p')).toHaveLength(1)
    expect(run).toContain('--cap-drop=ALL')
    expect(run).toContain('--cpus=1.5')
    expect(run).toContain('browser-profile-p:/profile')
    expect(run.join(' ')).not.toContain('NEKO')
    expect(pod.cdpEndpoint).toBe('127.0.0.1:42001')
  })

  it('our own browser is never published to the world', async () => {
    const run = (await started(undefined, true)).calls.find(
      a => a[0] === 'run'
    )!
    expect(run).toContain('127.0.0.1:0:8080')
    expect(run.join(' ')).not.toContain(':9223')
  })
})
