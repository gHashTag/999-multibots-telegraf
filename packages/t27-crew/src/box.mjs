// The box of an agent and of a check on a Mac: they see the system, their own folder and what crew.json names, and
// nothing of the owner. Another system has no box here yet, and without a box nothing runs (fail closed).
import { existsSync, mkdirSync, realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const BIN = '/usr/bin/sandbox-exec'
export const canBox = () => process.platform === 'darwin' && existsSync(BIN)
const real = p => (existsSync(p) ? realpathSync(p) : p)
const at = p => `(subpath ${JSON.stringify(real(p))})`
export const home = p => p.replace(/^~(?=\/|$)/, homedir())

// Programs that start another one outside of the box, and those that open doors of the owner.
const NEVER = [
  '/usr/bin/open',
  '/usr/bin/osascript',
  '/bin/launchctl',
  '/usr/bin/crontab',
  '/usr/bin/at',
  '/usr/bin/ssh',
  '/usr/bin/security',
  '/usr/bin/sudo',
]

export function profile({ tree, own, reads = [], net }) {
  return [
    '(version 1)',
    '(allow default)',
    `(deny file-read* ${['/Users', '/Volumes', '/private/tmp', homedir()].map(at).join(' ')})`,
    '(deny file-write*)',
    `(allow file-read-metadata ${at('/Users')} ${at('/private/tmp')} ${at(homedir())})`,
    reads.length
      ? `(allow file-read* ${reads.map(r => at(home(r))).join(' ')})`
      : '',
    `(allow file-read* file-write* ${at(tree)} ${at(own)} (subpath "/dev"))`,
    '(deny appleevent-send)',
    '(deny mach-lookup (global-name "com.apple.SecurityServer") (global-name "com.apple.securityd.xpc") (global-name "com.apple.coreservices.launchservicesd") (global-name "com.apple.pasteboard.1") (global-name-regex #"^com\\.apple\\.lsd"))',
    `(deny process-exec ${NEVER.map(p => `(literal "${p}")`).join(' ')})`,
    '(deny network-outbound (remote unix-socket))',
    net
      ? '(allow network-outbound (literal "/private/var/run/mDNSResponder"))'
      : '(deny network*)',
  ]
    .filter(Boolean)
    .join('\n')
}

/** The command in its box, with a home of its own. */
export function boxed(cmd, { tree, own, reads, env, net = true }) {
  if (!canBox())
    throw new Error('no box on this system: nothing is run without one')
  const tmp = join(own, 'tmp')
  mkdirSync(tmp, { recursive: true, mode: 0o700 })
  return {
    cmd: [BIN, '-p', profile({ tree, own, reads, net }), ...cmd],
    env: { ...env, HOME: real(own), TMPDIR: real(tmp) },
  }
}
