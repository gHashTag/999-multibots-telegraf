/**
 * WHERE ONE PERSON'S BROWSER ACTUALLY RUNS.
 *
 * The broker must not know whether a pod is a container on this machine or a
 * machine on a cloud with an API, because that answer is going to change: the
 * pod was proven locally first (docker), and the place it belongs in
 * production is a platform that can start and stop a machine per session.
 * Everything the broker needs is behind this interface, so swapping the
 * platform is a new file here and nothing else.
 *
 * WHAT A DRIVER MUST NEVER LEAK. `endpoint` is where the viewer stream is
 * served INSIDE our network. It does not travel to the client: the broker
 * hands out a path through itself instead. A pod address in a browser is an
 * address anybody can try, and the thing behind it is somebody's logged-in
 * browser.
 *
 * Measured 2026-09-20: the pod answers on 8080 about 9.5 s after start and
 * costs ~743 MiB at rest with ~0% CPU when nobody is watching. Those two
 * numbers are why sessions are started on demand and stopped when idle rather
 * than kept warm.
 */

import { closeRelay, openRelay } from './cdp-relay'

export interface PodHandle {
  /** What the driver calls this pod. Internal; never sent to a client. */
  podId: string
  /** host:port of the viewer stream, inside our network. Never sent out. */
  endpoint: string
  /**
   * host:port of the pod's CDP bridge -- how an AGENT drives the same browser
   * the person is watching. Inside our network, never published, never sent
   * to a client: whoever reaches CDP reads every cookie in the profile.
   */
  cdpEndpoint: string
  /**
   * The passwords THIS POD actually accepts, when the driver does not set
   * them itself.
   *
   * The docker driver starts a fresh container and injects the tokens the
   * broker minted, so they agree by construction. A provisioned pod cannot
   * be told its password per visit -- it was started once, with its own. The
   * broker used to store its freshly minted pair regardless, so the proxy
   * swapped a password the pod had never heard of into the pod's login and
   * the viewer could never sign in: `fixed` had never worked end to end.
   * When these are present, the broker stores THEM.
   */
  viewToken?: string
  adminToken?: string
}

export interface StartInput {
  sessionId: string
  /**
   * The person's profile, which outlives this session. Everything the whole
   * product is for -- the accounts they signed into themselves -- lives here.
   */
  profileId: string
  /** Lets the person watch and take over. This one they receive. */
  viewToken: string
  /** Lets the holder change the room itself. This one they never receive. */
  adminToken: string
}

export interface PodDriver {
  readonly name: string
  start(input: StartInput): Promise<PodHandle>
  stop(podId: string): Promise<void>
  alive(podId: string): Promise<boolean>
  /**
   * Put the browser back the way a fresh one is, keeping the profile.
   *
   * Only for drivers whose `stop` cannot stop anything. A driver that really
   * stops needs nothing here: the caller stops and starts, and that IS the
   * restart. Absent means exactly that.
   *
   * Returns false when this deployment has no way to do it, so the caller can
   * say so rather than report a restart that never happened -- the bug that
   * kept a broken browser running for three days (health.ts).
   */
  restart?(podId: string): Promise<boolean>
  /** The red button: the person's logins, gone. Not part of stopping. */
  wipeProfile(profileId: string): Promise<void>
}

/** Injected so the driver can be tested without a container runtime. */
export type Exec = (file: string, args: string[]) => Promise<{ stdout: string }>

export const DEFAULT_POD_IMAGE = 'f0-pod:v3'

/**
 * WHY A POD NEEDS A PORT OF ITS OWN FOR THE PICTURE.
 *
 * Signalling rides the proxy; WebRTC media does not. Left alone, the pod
 * offers ICE candidates on its container address, the viewer cannot reach
 * them, and the whole thing fails exactly as measured 2026-09-20:
 *
 *   ICE connection state changed: failed
 *   undeclaredMediaProcessor failed to open SrtpSession
 *
 * The cure is to give the pod one muxed UDP port, publish it on the host
 * unchanged, and tell the pod which address to advertise (NAT1TO1). The port
 * must be identical inside and out, because the number is what goes into the
 * candidate.
 */
/** Where neko's Chromium keeps the profile; read from its own launch config. */
export const PROFILE_PATH = '/home/neko/.config/chromium'

/**
 * The port the pod's socat bridge listens on. Chromium's own CDP stays on
 * loopback inside the container -- it ignores --remote-debugging-address --
 * so the bridge is the only way in, and it is bound to LOOPBACK OF THE HOST
 * here, never to a public interface.
 */
export const CDP_BRIDGE_PORT = 9223

/**
 * Seconds Chromium is given to shut down before it is killed.
 *
 * THIS IS NOT A TIDINESS SETTING. Chromium writes session cookies to disk on
 * a clean exit; a killed browser loses exactly what this whole feature
 * exists to keep. `docker rm -f` sends SIGKILL, so stopping goes through
 * `docker stop` first and only then removes the container.
 */
export const STOP_GRACE_SECONDS = 15

export const MUX_PORT_MIN = 52000
export const MUX_PORT_MAX = 52999

/**
 * OUR OWN BROWSER: T27B (gHashTag's t27b-browser-agent, services/person-browser).
 *
 * One Chromium, one black window of our own, pictures and hands over one
 * WebSocket through the broker. So there is no media port, no address to
 * advertise and nothing of the pod on the internet. It keeps the same volume:
 * the logins a person made in the previous engine are still theirs.
 */
export const T27B_IMAGE = 't27b-browser:local'
export const T27B_PROFILE_PATH = '/profile'

/** What a T27B pod is started with. Its numbers are person-browser.t27's. */
export function t27bRunArgs(input: StartInput): string[] {
  return [
    '--shm-size=1g',
    '--cap-drop=ALL',
    '--security-opt=no-new-privileges',
    /* A page of moving stars took 2.2 of the server's 4 cores (2026-12-28). */
    '--cpus=1.5',
    '--memory=2g',
    '--pids-limit=600',
    '-e',
    `T27B_VIEW_TOKEN=${input.viewToken}`,
    '-e',
    `T27B_ADMIN_TOKEN=${input.adminToken}`,
    '-v',
    `${volumeNameFor(input.profileId)}:${T27B_PROFILE_PATH}`,
  ]
}

/** One volume per profile. The id is opaque, so the name says nothing. */
export function volumeNameFor(profileId: string): string {
  return `browser-profile-${profileId}`
}

export function pickMuxPort(random: () => number = Math.random): number {
  return MUX_PORT_MIN + Math.floor(random() * (MUX_PORT_MAX - MUX_PORT_MIN + 1))
}

/**
 * A pod per session as a local container. This is the driver the pod was
 * proven with, and it stays useful after the cloud driver exists: it is what
 * a developer runs, and what the tests of everything above it run against.
 */
export function dockerDriver(opts: {
  exec: Exec
  image?: string
  /** Screen the person will see. Bigger costs more pixels to encode. */
  screen?: string
  /** Our own browser instead of neko (T27B_IMAGE). */
  own?: boolean
  /** Address the pod should advertise for media. Not where it listens. */
  advertise?: string
  /**
   * The docker gateway, when the broker itself runs in a container: the pod's
   * window is published there and not to the world, and the agent goes through
   * cdp-relay.ts. Unset: a broker on the machine itself, loopback is enough.
   */
  reachHost?: string
  /** Opens the agent's way into a pod and answers its address. */
  relay?: (podId: string) => Promise<string>
  /** Asks a T27B pod whether its window answers. */
  answers?: (endpoint: string) => Promise<boolean>
  random?: () => number
}): PodDriver {
  const image = opts.image || (opts.own ? T27B_IMAGE : DEFAULT_POD_IMAGE)
  const screen = opts.screen || '1280x800@30'
  const advertise = opts.advertise || '127.0.0.1'
  const reachHost = opts.reachHost?.trim() || ''
  /* T27B has no bridge of its own at all: the relay is the only way in. */
  const relayed = Boolean(reachHost || opts.own)
  const relay = opts.relay ?? openRelay
  const answers =
    opts.answers ??
    (at =>
      fetch(`http://${at}/health`, { signal: AbortSignal.timeout(2000) }).then(
        r => r.ok,
        () => false
      ))
  const nameOf = (sessionId: string) => `browser-${sessionId}`
  /* A pod outlives the broker; its relay does not, and its address is kept. */
  const restored = relayed
    ? opts
        .exec('docker', [
          'ps',
          '--filter',
          'name=^browser-',
          '--format',
          '{{.Names}}',
        ])
        .then(({ stdout }) =>
          Promise.all(
            stdout
              .split('\n')
              .filter(n => n.startsWith('browser-'))
              .map(n => relay(n))
          )
        )
        .catch(e => console.warn('[browser] a relay was not restored:', e))
    : Promise.resolve()

  return {
    name: 'docker',

    async start(input) {
      const podId = nameOf(input.sessionId)
      await restored
      /*
       * The person's password IS the session's view token, so watching the
       * room and holding the token are the same thing and there is no shared
       * password to leak. The admin password is a different secret the client
       * never sees: whoever has it can change the room, and the client has no
       * business doing that to a browser we are responsible for.
       *
       * Port 0 lets the host pick a free one -- sessions come and go, and a
       * fixed port would collide with the next person's pod.
       */
      const mux = pickMuxPort(opts.random)
      const engine = opts.own
        ? t27bRunArgs(input)
        : [
            '--shm-size=1g',
            '-e',
            `NEKO_DESKTOP_SCREEN=${screen}`,
            /* The person's first touch takes control (see the pod Dockerfile). */
            '-e',
            'NEKO_SESSION_IMPLICIT_HOSTING=true',
            '-e',
            `NEKO_MEMBER_MULTIUSER_USER_PASSWORD=${input.viewToken}`,
            '-e',
            `NEKO_MEMBER_MULTIUSER_ADMIN_PASSWORD=${input.adminToken}`,
            '-e',
            `NEKO_WEBRTC_UDPMUX=${mux}`,
            '-e',
            `NEKO_WEBRTC_TCPMUX=${mux}`,
            '-e',
            `NEKO_WEBRTC_NAT1TO1=${advertise}`,
            '-v',
            `${volumeNameFor(input.profileId)}:${PROFILE_PATH}`,
            /* Same number inside and out: the candidate carries the number. */
            '-p',
            `${mux}:${mux}/udp`,
            '-p',
            `${mux}:${mux}/tcp`,
          ]
      await opts.exec('docker', [
        'run',
        '-d',
        '--name',
        podId,
        ...engine,
        '-p',
        reachHost
          ? `${reachHost}:0:8080`
          : opts.own
            ? '127.0.0.1:0:8080'
            : '0:8080',
        /* Loopback only: the agent runs here, the internet does not. */
        ...(relayed ? [] : ['-p', `127.0.0.1:0:${CDP_BRIDGE_PORT}`]),
        image,
      ])

      const { stdout } = await opts.exec('docker', ['port', podId, '8080'])
      const endpoint = firstMapping(stdout)
      const cdpEndpoint = relayed
        ? await relay(podId)
        : firstMapping(
            (
              await opts.exec('docker', [
                'port',
                podId,
                String(CDP_BRIDGE_PORT),
              ])
            ).stdout
          )
      if (!endpoint || !cdpEndpoint) {
        await opts.exec('docker', ['rm', '-f', podId]).catch(() => undefined)
        throw new Error(`pod ${podId} started but published no port`)
      }
      const window = reachHost
        ? `${reachHost}:${endpoint.split(':').pop()}`
        : endpoint
      /*
       * It answers once its Chromium has opened a page. Handed out earlier,
       * the person met "browser pod is not reachable" (measured 2026-12-28).
       */
      const until = Date.now() + 45_000
      while (opts.own && !(await answers(window))) {
        if (Date.now() > until) {
          await this.stop(podId).catch(() => undefined)
          throw new Error('the browser did not start')
        }
        await new Promise(r => setTimeout(r, 250))
      }
      return { podId, endpoint: window, cdpEndpoint }
    },

    async stop(podId) {
      closeRelay(podId)
      /* Graceful first -- see STOP_GRACE_SECONDS. Killing loses the logins. */
      await opts
        .exec('docker', ['stop', '-t', String(STOP_GRACE_SECONDS), podId])
        .catch(() => undefined)
      await opts.exec('docker', ['rm', '-f', podId])
    },

    async wipeProfile(profileId) {
      await opts.exec('docker', [
        'volume',
        'rm',
        '-f',
        volumeNameFor(profileId),
      ])
    },

    async alive(podId) {
      try {
        const { stdout } = await opts.exec('docker', [
          'inspect',
          '-f',
          '{{.State.Running}}',
          podId,
        ])
        return stdout.trim() === 'true'
      } catch {
        /* An inspect that fails means no such container, which is not alive. */
        return false
      }
    },
  }
}

/**
 * WHICH DRIVER THIS DEPLOYMENT HAS, OR HONESTLY NONE.
 *
 * Railway runs the broker but cannot run pods: no API to start a machine per
 * session, and no way to publish the UDP range WebRTC needs. So the driver is
 * chosen by configuration and the absence of one is a real answer -- the
 * route then refuses with "not configured" instead of failing somewhere
 * deeper and looking like a broken browser.
 */
/**
 * A POD THAT IS ALREADY THERE, BECAUSE RAILWAY CANNOT MAKE ONE PER SESSION.
 *
 * Railway is this project's hosting, and it runs containers happily -- but it
 * has no API to start a machine for a visit and stop it after, and no UDP for
 * WebRTC (neko's TCP mux covers that, through a Railway TCP proxy). So on
 * Railway a pod is a SERVICE somebody provisioned once, and this driver hands
 * that one out.
 *
 * WHAT THAT COSTS, said plainly rather than discovered later:
 *
 *   - One browser, not one per client. The broker still refuses to give it to
 *     two people (telegram_id is the primary key of `browser_sessions`), so
 *     the second person is told no rather than shown somebody else's mail.
 *   - `stop` cannot stop it: a Railway service does not scale to zero on
 *     request. It is a no-op here, and the idle reaper therefore frees
 *     nothing. The row still goes, so the session ends and the viewer's token
 *     stops working -- which is the part that matters for safety.
 *   - Because `stop` is a no-op, stop-then-start is NOT a restart: it hands the
 *     same Chromium back. A pod whose Chromium has stopped being a browser is
 *     cured by a restart and only by a restart (health.ts), so `restart` here
 *     goes to Railway's own API and restarts the service -- which keeps the
 *     profile, because the profile is on a volume. Unconfigured, it returns
 *     false instead of lying.
 *   - The profile is whatever that service has on its volume. `wipeProfile`
 *     cannot reach it from here and says so by failing, rather than
 *     pretending somebody was forgotten.
 *
 * None of this is a compromise of the architecture: it is the same
 * `PodDriver` seam, with the platform's real shape behind it.
 */
/** Railway's public API. Overridable only so a test never leaves the process. */
export const RAILWAY_API = 'https://backboard.railway.com/graphql/v2'

export interface RailwayServiceRef {
  token: string
  serviceId: string
  environmentId: string
  api?: string
  fetchImpl?: typeof fetch
}

const DEPLOYMENT_QUERY = `query($input: DeploymentListInput!) {
  deployments(first: 1, input: $input) { edges { node { id } } }
}`

const RESTART_MUTATION = `mutation($id: String!) { deploymentRestart(id: $id) }`

/**
 * TWO KINDS OF RAILWAY TOKEN, AND THE SHAPE DOES NOT SAY WHICH.
 *
 * An account token authenticates as `Authorization: Bearer`; a project token --
 * the one worth using here, because it reaches only this project -- has its own
 * header and is refused by the other. They are indistinguishable by looking at
 * them, so the account header is tried first and a refusal is retried as a
 * project token. Whoever configures this then cannot configure it wrongly.
 */
const AUTH_HEADERS = (token: string): Record<string, string>[] => [
  { authorization: `Bearer ${token}` },
  { 'project-access-token': token },
]

const REFUSED = /not authorized|unauthorized|invalid token/i

async function graphql(
  ref: RailwayServiceRef,
  query: string,
  variables: Record<string, unknown>
): Promise<Record<string, unknown> | null> {
  const call = ref.fetchImpl ?? fetch
  let refusal = 'refused'
  for (const auth of AUTH_HEADERS(ref.token)) {
    const res = await call(ref.api ?? RAILWAY_API, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...auth },
      body: JSON.stringify({ query, variables }),
    })
    if (res.status === 401 || res.status === 403) {
      refusal = `HTTP ${res.status}`
      continue
    }
    if (!res.ok) throw new Error(`railway API HTTP ${res.status}`)
    const body = (await res.json()) as {
      data?: Record<string, unknown>
      errors?: { message?: string }[]
    }
    const said = body.errors?.[0]?.message
    if (said && REFUSED.test(said)) {
      refusal = said
      continue
    }
    if (said) throw new Error(`railway API: ${said}`)
    return body.data ?? null
  }
  throw new Error(`railway API: ${refusal}`)
}

/**
 * RESTART THE SERVICE THE POD IS, WITHOUT REBUILDING IT.
 *
 * `deploymentRestart` restarts the container of a deployment that already
 * exists -- no build, no new image, and the volume comes back attached, which
 * is why the person's logins survive. A redeploy would also work and would
 * rebuild; nothing here needs a build.
 *
 * The deployment id is asked for first because it changes with every deploy,
 * so it cannot be configuration.
 */
export async function railwayRestart(ref: RailwayServiceRef): Promise<boolean> {
  if (!ref.token || !ref.serviceId || !ref.environmentId) return false
  const found = await graphql(ref, DEPLOYMENT_QUERY, {
    input: {
      serviceId: ref.serviceId,
      environmentId: ref.environmentId,
      /*
       * A FILTER, NOT A VALUE (2026-09-26). `status: 'SUCCESS'` is what this
       * asked for first, and the live API answers HTTP 400 "Problem
       * processing request" to it: DeploymentStatusInput is an object of
       * `in` / `notIn` lists, so a bare enum is not even a valid document.
       * The restart was therefore impossible in production no matter how the
       * three variables were set, and the fault was invisible until the token
       * existed and the query was finally sent -- there was nothing to send it
       * with before. Verified against the pod's own service the same day: the
       * corrected query answers with deployment 4c99ba3f, SUCCESS, created
       * 2026-09-23T11:21:26Z, which is exactly the last time the pod really
       * restarted.
       */
      status: { in: ['SUCCESS'] },
    },
  })
  const edges = (
    found?.deployments as { edges?: { node?: { id?: unknown } }[] } | undefined
  )?.edges
  const id = edges?.[0]?.node?.id
  if (typeof id !== 'string' || !id) {
    throw new Error('railway API: the pod service has no successful deployment')
  }
  const done = await graphql(ref, RESTART_MUTATION, { id })
  return done?.deploymentRestart === true
}

export function fixedDriver(opts: {
  endpoint: string
  /** Where the agent reaches this pod. Absent means agents cannot drive it. */
  cdpEndpoint?: string
  /** The pod's own NEKO_MEMBER_MULTIUSER_USER_PASSWORD. */
  viewPassword?: string
  /** The pod's own NEKO_MEMBER_MULTIUSER_ADMIN_PASSWORD. */
  adminPassword?: string
  /**
   * How this deployment restarts the service the pod is. Absent means it
   * cannot, and `restart` says false rather than pretending.
   */
  restartService?: () => Promise<boolean>
}): PodDriver {
  const endpoint = opts.endpoint.replace(/^https?:\/\//, '').replace(/\/+$/, '')
  const cdp = (opts.cdpEndpoint || '')
    .replace(/^https?:\/\//, '')
    .replace(/\/+$/, '')
  return {
    name: 'fixed',
    async start() {
      return {
        podId: `fixed:${endpoint}`,
        endpoint,
        cdpEndpoint: cdp,
        ...(opts.viewPassword ? { viewToken: opts.viewPassword } : {}),
        ...(opts.adminPassword ? { adminToken: opts.adminPassword } : {}),
      }
    },
    async stop() {
      /* Nothing to stop. The session row is dropped by the caller. */
    },
    async restart() {
      if (!opts.restartService) return false
      return opts.restartService()
    },
    async alive() {
      /*
       * It is a provisioned service: if it is down, the proxy fails and the
       * person sees that. Claiming it is dead here would make the broker
       * start a "new" one, which is the same pod, on a loop.
       */
      return true
    },
    async wipeProfile() {
      throw new Error(
        'this deployment cannot wipe the profile: the pod is a provisioned service'
      )
    },
  }
}

export function driverFromEnv(
  env: Record<string, string | undefined>,
  exec: Exec
): PodDriver | null {
  const choice = (env.BROWSER_POD_DRIVER || '').trim().toLowerCase()
  if (choice === 'fixed') {
    const endpoint = (env.BROWSER_POD_ENDPOINT || '').trim()
    /*
     * The three that make a restart possible. The environment is the one the
     * broker itself runs in (Railway sets RAILWAY_ENVIRONMENT_ID); the service
     * is the POD's, which is somebody else's service, so it must be named.
     */
    const ref = {
      token: (env.RAILWAY_API_TOKEN || '').trim(),
      serviceId: (env.BROWSER_POD_SERVICE_ID || '').trim(),
      environmentId: (
        env.BROWSER_POD_ENVIRONMENT_ID ||
        env.RAILWAY_ENVIRONMENT_ID ||
        ''
      ).trim(),
      /* Only so a test never reaches the real API. */
      ...((env.RAILWAY_API || '').trim()
        ? { api: (env.RAILWAY_API || '').trim() }
        : {}),
    }
    const canRestart = !!(ref.token && ref.serviceId && ref.environmentId)
    /* Configured as "fixed" with nowhere to point is not configured. */
    return endpoint
      ? fixedDriver({
          endpoint,
          cdpEndpoint: (env.BROWSER_POD_CDP || '').trim(),
          ...(canRestart ? { restartService: () => railwayRestart(ref) } : {}),
          viewPassword:
            (env.BROWSER_POD_VIEW_PASSWORD || '').trim() || undefined,
          adminPassword:
            (env.BROWSER_POD_ADMIN_PASSWORD || '').trim() || undefined,
        })
      : null
  }
  if (choice === 'docker') {
    return dockerDriver({
      exec,
      image: env.BROWSER_POD_IMAGE,
      own: env.BROWSER_POD_ENGINE?.trim() === 't27b',
      screen: env.BROWSER_POD_SCREEN,
      advertise: env.BROWSER_POD_ADVERTISE?.trim() || undefined,
      reachHost: env.BROWSER_POD_REACH_HOST,
    })
  }
  return null
}

/**
 * `docker port` prints one line per mapping and can print several: IPv4 and
 * IPv6 for the same port. Any one of them reaches the pod, so the first
 * usable line wins -- but an empty answer must not be read as success, which
 * is why this returns null instead of a half-formed address.
 */
export function firstMapping(stdout: string): string | null {
  for (const line of stdout.split('\n')) {
    const value = line.trim()
    if (!value) continue
    /* Shapes seen: "0.0.0.0:32768" and ":::32768". */
    const port = value.split(':').pop()
    if (!port || !/^\d+$/.test(port)) continue
    return `127.0.0.1:${port}`
  }
  return null
}
