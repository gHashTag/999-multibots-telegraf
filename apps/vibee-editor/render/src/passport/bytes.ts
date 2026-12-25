/**
 * BYTES IN, BYTES OUT: what a passport file really is, and the export archive.
 *
 * The type is read from the first bytes, never from the header a client sends:
 * these files are served back, one of them on a public page, and an HTML page
 * labelled `image/png` must not get that far.
 */
import type { IncomingMessage } from 'node:http'

export type FileType = { mime: string; ext: string }

const at = (b: Buffer, from: number, to: number) =>
  b.toString('latin1', from, to)

export function imageTypeOf(b: Buffer): FileType | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)
    return { mime: 'image/jpeg', ext: 'jpg' }
  if (at(b, 0, 8) === '\x89PNG\r\n\x1a\n')
    return { mime: 'image/png', ext: 'png' }
  if (at(b, 0, 4) === 'RIFF' && at(b, 8, 12) === 'WEBP')
    return { mime: 'image/webp', ext: 'webp' }
  return null
}

export function audioTypeOf(b: Buffer): FileType | null {
  if (b.length < 12) return null
  if (at(b, 0, 4) === 'OggS') return { mime: 'audio/ogg', ext: 'ogg' }
  if (at(b, 0, 4) === '\x1aE\xdf\xa3')
    return { mime: 'audio/webm', ext: 'webm' }
  if (at(b, 0, 4) === 'RIFF' && at(b, 8, 12) === 'WAVE')
    return { mime: 'audio/wav', ext: 'wav' }
  if (at(b, 4, 8) === 'ftyp') return { mime: 'audio/mp4', ext: 'm4a' }
  if (at(b, 0, 3) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0))
    return { mime: 'audio/mpeg', ext: 'mp3' }
  return null
}

export class BodyTooLarge extends Error {}

/** The request body, refused as soon as it passes `max` bytes. */
export async function readBytes(
  req: IncomingMessage,
  max: number
): Promise<Buffer> {
  const parts: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    size += (chunk as Buffer).length
    if (size > max) throw new BodyTooLarge()
    parts.push(chunk as Buffer)
  }
  return Buffer.concat(parts)
}

const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

function crc32(b: Buffer): number {
  let c = 0xffffffff
  for (const byte of b) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

/**
 * A ZIP with its members stored as they are. The photo and the sound are
 * already compressed, so a deflate pass would buy nothing for a dependency.
 */
export function zipOf(files: Array<{ name: string; data: Buffer }>): Buffer {
  const local: Buffer[] = []
  const central: Buffer[] = []
  let offset = 0
  for (const f of files) {
    const name = Buffer.from(f.name, 'utf8')
    const head = Buffer.alloc(26)
    head.writeUInt16LE(20, 0) // version needed
    head.writeUInt16LE(0x0800, 2) // names are UTF-8
    head.writeUInt16LE(0, 4) // stored
    head.writeUInt16LE(0, 6) // time
    head.writeUInt16LE(0x21, 8) // 1980-01-01: a fixed, valid date
    head.writeUInt32LE(crc32(f.data), 10)
    head.writeUInt32LE(f.data.length, 14)
    head.writeUInt32LE(f.data.length, 18)
    head.writeUInt16LE(name.length, 22)
    local.push(Buffer.from('PK\x03\x04', 'latin1'), head, name, f.data)
    const tail = Buffer.alloc(14)
    tail.writeUInt32LE(offset, 10)
    central.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), head, tail, name)
    offset += 30 + name.length + f.data.length
  }
  const dir = Buffer.concat(central)
  const end = Buffer.alloc(22)
  end.write('PK\x05\x06', 0, 'latin1')
  end.writeUInt16LE(files.length, 8)
  end.writeUInt16LE(files.length, 10)
  end.writeUInt32LE(dir.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...local, dir, end])
}
