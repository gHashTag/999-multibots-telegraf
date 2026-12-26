// A zip with its files stored as they are: pictures and films are packed already. No library, no network.
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c })
export const crc32 = (u: Uint8Array) => { let c = 0xffffffff; for (let i = 0; i < u.length; i++) c = TABLE[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
const row = (...parts: [number, number][]) => { const v = new DataView(new ArrayBuffer(parts.reduce((s, [n]) => s + n, 0))); let at = 0; for (const [n, x] of parts) { if (n === 4) v.setUint32(at, x, true); else v.setUint16(at, x, true); at += n } return new Uint8Array(v.buffer) }

export async function zip(files: { name: string; blob: Blob }[]): Promise<Blob> {
  const out: BlobPart[] = [], list: BlobPart[] = []
  let at = 0, size = 0
  for (const f of files) {
    const data = new Uint8Array(await f.blob.arrayBuffer()), name = new TextEncoder().encode(f.name)
    // version 20, names in UTF-8, stored, 1 January 1980
    const same: [number, number][] = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 33], [4, crc32(data)], [4, data.length], [4, data.length], [2, name.length], [2, 0]]
    const local = row([4, 0x04034b50], ...same), central = row([4, 0x02014b50], [2, 20], ...same, [2, 0], [2, 0], [2, 0], [4, 0], [4, at])
    out.push(local, name, f.blob); list.push(central, name)
    at += local.length + name.length + data.length; size += central.length + name.length
  }
  return new Blob([...out, ...list, row([4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, at], [2, 0])], { type: 'application/zip' })
}
