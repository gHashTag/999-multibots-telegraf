/**
 * THE AGENT'S WAY TO A POD WHEN THE BROKER ITSELF RUNS IN A CONTAINER.
 *
 * Whoever reaches a pod's debugging port reads every cookie of the person, so
 * the pod publishes it on the loopback of the host and nowhere else. A broker
 * in a container has another loopback: every agent got ECONNREFUSED while the
 * person saw the picture (measured 2026-12-28). Publishing the port on the
 * docker bridge would hand it to every container of the machine. Here nothing
 * is published: the broker listens on ITS OWN loopback and carries the bytes
 * through `docker exec` into the pod, a door it already holds.
 */
import { spawn } from 'node:child_process'
import { createServer, type Server } from 'node:net'

const FIRST = 42_000 // t27-plumbing: a port inside our own container
const SPAN = 1_000 // t27-plumbing: how many of them

const open = new Map<string, Server>()

/**
 * The same port for the same pod every time, because the address is kept in
 * browser_sessions and must hold after the broker restarts.
 */
export const relayPortOf = (podId: string): number =>
  FIRST +
  ([...podId].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % SPAN)

export type Carry = (podId: string) => { command: string; args: string[] }

const throughDocker: Carry = podId => ({
  command: 'docker',
  args: ['exec', '-i', podId, 'socat', '-', 'TCP:127.0.0.1:9222'],
})

/** Opens the relay of a pod, once. Resolves with the address to dial. */
export function openRelay(
  podId: string,
  carry: Carry = throughDocker
): Promise<string> {
  const port = relayPortOf(podId)
  const address = `127.0.0.1:${port}`
  if (open.has(podId)) return Promise.resolve(address)
  const server = createServer(socket => {
    const { command, args } = carry(podId)
    const child = spawn(command, args, { stdio: ['pipe', 'pipe', 'ignore'] })
    const drop = () => {
      socket.destroy()
      child.stdin.destroy()
      child.kill()
    }
    socket.on('error', drop).on('close', drop)
    child.on('error', drop)
    child.stdin.on('error', drop)
    child.stdout.on('error', drop)
    socket.pipe(child.stdin)
    child.stdout.pipe(socket)
  })
  open.set(podId, server)
  return new Promise((resolve, reject) => {
    server.once('error', e => {
      open.delete(podId)
      reject(e)
    })
    server.listen(port, '127.0.0.1', () => {
      server.unref()
      resolve(address)
    })
  })
}

export function closeRelay(podId: string): void {
  open.get(podId)?.close()
  open.delete(podId)
}
