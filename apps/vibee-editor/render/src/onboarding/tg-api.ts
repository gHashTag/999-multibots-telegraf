/**
 * ANY READING METHOD OF THE TELEGRAM API, BY ITS NAME.
 *
 * The named tools (tg_dialogs, tg_send...) cover the daily work; this one
 * covers the rest of the reading side of the API without a tool per method.
 * What it will not call, and why:
 *   - anything that writes: a message to a person is a proposal the owner
 *     presses for (tg_send), and that press must not have a way round it;
 *   - account, auth, payments, phone: the keys of the account and the money.
 * The service chat 777000 carries sign-in codes, so nothing of it is returned.
 */
const SPACES = [
  'bots',
  'channels',
  'chatlists',
  'contacts',
  'help',
  'messages',
  'photos',
  'premium',
  'stats',
  'stickers',
  'stories',
  'updates',
  'users',
]
const READS = /^(Get|Search|Check|Resolve)[A-Z]\w*$/
/** Named like reading, but they press a button, export keys or show codes. */
const NOT_READS =
  /^(GetBotCallbackAnswer|GetDhConfig|GetInlineBotResults|GetBotInfoToken|GetAdminedBots)$/
const SERVICE = '777000'
const SAFE_SIZE = 60_000 // t27-plumbing: how much JSON one MCP answer carries

export function methodOf(name: string): [string, string] {
  const [space, raw, extra] = String(name).split('.')
  const method = raw ? raw[0].toUpperCase() + raw.slice(1) : ''
  if (extra !== undefined || !SPACES.includes(space))
    throw new Error(
      `method: one of ${SPACES.join(', ')} -- as in messages.getDialogs`
    )
  if (!READS.test(method) || NOT_READS.test(method))
    throw new Error(
      `${name} is not a reading method. To write to a person use tg_send, to talk to a bot use bot_walk.`
    )
  return [space, method]
}

const idOf = (peer: any): string =>
  String(peer?.userId ?? peer?.value ?? peer ?? '')

/** GramJS objects as plain JSON: no bytes, no service chat. */
export function plain(v: any, depth = 0): unknown {
  if (v === null || v === undefined) return v
  if (typeof v === 'bigint') return String(v)
  if (typeof v !== 'object') return v
  if (Buffer.isBuffer(v) || v instanceof Uint8Array) return undefined
  if (depth > 12) return '...'
  if (Array.isArray(v))
    return v.map(x => plain(x, depth + 1)).filter(x => x !== undefined)
  // big-integer, the library's own number.
  if (typeof v.toJSNumber === 'function') return v.toString()
  if (idOf(v.peerId) === SERVICE || idOf(v.fromId) === SERVICE) return undefined
  const out: Record<string, unknown> = {}
  if (v.className) out._ = v.className
  for (const [k, x] of Object.entries(v)) {
    if (
      /^(_|CONSTRUCTOR_ID|SUBCLASS_OF_ID|className|classType|originalArgs)/.test(
        k
      )
    )
      continue
    if (/^(accessHash|fileReference|phone)$/.test(k)) continue
    const p = plain(x, depth + 1)
    if (p !== undefined && p !== null && p !== false) out[k] = p
  }
  return out
}

export async function callRead(
  c: any,
  Api: any,
  name: string,
  args: Record<string, unknown>
): Promise<unknown> {
  const [space, method] = methodOf(name)
  if (JSON.stringify(args ?? {}).includes(SERVICE))
    throw new Error(
      'The service chat of Telegram carries sign-in codes and is not read.'
    )
  const Method = Api[space]?.[method]
  if (typeof Method !== 'function')
    throw new Error(`Telegram has no method ${space}.${method}`)
  const { default: bigInt } = await import('big-integer')
  const given: Record<string, unknown> = { ...args }
  if (given.hash === undefined) given.hash = bigInt(0)
  else if (typeof given.hash !== 'object')
    given.hash = bigInt(String(given.hash))
  // An empty peer as the start of a list, which every first page needs.
  if (method === 'GetDialogs' && !given.offsetPeer)
    Object.assign(given, {
      offsetPeer: new Api.InputPeerEmpty(),
      offsetDate: given.offsetDate ?? 0,
      offsetId: given.offsetId ?? 0,
      limit: given.limit ?? 30,
    })
  const answer = plain(await c.invoke(new Method(given)))
  const size = JSON.stringify(answer)?.length ?? 0
  return size > SAFE_SIZE
    ? {
        cut: true,
        size,
        hint: 'ask for less: a smaller limit',
        text: JSON.stringify(answer).slice(0, SAFE_SIZE),
      }
    : answer
}
