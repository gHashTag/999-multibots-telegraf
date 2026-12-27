import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  forgetShelfTables,
  handleFiles,
  oneTimeLink,
  putFromUrl,
  putPart,
  safeName,
  typeOf,
  type ShelfDeps,
} from './shelf'

const png = Buffer.concat([
  Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'),
  Buffer.alloc(200, 7),
])
describe('what a file is', () => {
  it('is said by its bytes, not by its name', () => {
    expect(typeOf(png)).toBe('png')
    expect(typeOf(Buffer.from('0000ftypisom'))).toBe('mp4')
    expect(typeOf(Buffer.from('plain words'))).toBe('txt')
    for (const bad of ['<html>', ' <svg/>', '#!/bin/sh', '\x7fELF\0'])
      expect(typeOf(Buffer.from(bad, 'latin1'))).toBeNull()
  })
  it('its name loses the path and gets the ending of what it is', () => {
    expect(safeName('../../etc/passwd', 'txt')).toBe('passwd.txt')
    expect(safeName('photo.php', 'png')).toBe('photo.png')
    expect(safeName('...', 'jpg')).toBe('file.jpg')
  })
})

/* On a real Postgres and a real folder: FILES_DB is an empty database. */
const DB = process.env.FILES_DB
const quote = (v: unknown) =>
  v === null || v === undefined
    ? 'NULL'
    : typeof v === 'number'
      ? String(v)
      : `'${String(v).replace(/'/g, "''")}'`
const query: ShelfDeps['db']['query'] = async (sql, params = []) => {
  const text = sql.replace(/\$(\d+)/g, (_, i) => quote(params[Number(i) - 1]))
  const gives = /^\s*select|returning/i.test(text)
  const out = execFileSync(
    'psql',
    [
      DB!,
      '-qAtX',
      '-v',
      'ON_ERROR_STOP=1',
      '-c',
      gives ? `WITH q AS (${text}) SELECT json_agg(q) FROM q` : text,
    ],
    {
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  ).toString()
  return { rows: gives ? (JSON.parse(out.trim() || 'null') ?? []) : [] }
}

describe.skipIf(!DB)('the shelf, on a real database and a real folder', () => {
  const dir = mkdtempSync(join(tmpdir(), 'shelf-'))
  let base = ''
  const deps: ShelfDeps = {
    db: { query },
    dir,
    who: r => String(r.headers['x-who'] ?? '') || null,
    reach: async (_u, to) => writeFileSync(to, png),
  }
  const server = createServer((q, s) => void handleFiles(q, s, deps))
  beforeAll(async () => {
    forgetShelfTables()
    await new Promise<void>(ok => server.listen(0, '127.0.0.1', ok))
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/files`
  })
  afterAll(() => {
    server.close()
    rmSync(dir, { recursive: true, force: true })
  })
  const call = async (path: string, init: RequestInit = {}) => {
    const r = await fetch(base + path, init)
    const t = await r.text()
    return {
      status: r.status,
      headers: r.headers,
      ...(t.startsWith('{') ? JSON.parse(t) : { text: t }),
    } as any
  }
  const near = (url: string) => url.replace('https://app.t27.ai/api/files', '')

  it('without a key an upload is refused and nothing is left on the disk', async () => {
    expect((await call('', { method: 'POST', body: png })).status).toBe(401)
    expect(
      (
        await call('', {
          method: 'POST',
          body: png,
          headers: { 'x-upload-key': 't27up_wrong' },
        })
      ).status
    ).toBe(401)
    expect((await call('/up/wrong', { method: 'PUT', body: png })).status).toBe(
      403
    )
    expect(readdirSync(dir)).toEqual([])
  })
  it('a file is put and read back whole and in a part', async () => {
    const a = await call('', {
      method: 'POST',
      body: png,
      headers: {
        'x-who': '1',
        'x-filename': encodeURIComponent('my photo.png'),
      },
    })
    expect(a).toMatchObject({
      status: 200,
      name: 'my-photo.png',
      type: 'image/png',
      size: png.length,
    })
    const r = await fetch(base + near(a.url))
    expect(Buffer.from(await r.arrayBuffer()).equals(png)).toBe(true)
    expect(r.headers.get('x-content-type-options')).toBe('nosniff')
    const p = await fetch(base + near(a.url), {
      headers: { range: 'bytes=0-3' },
    })
    expect(p.status).toBe(206)
    expect((await p.arrayBuffer()).byteLength).toBe(4)
  })
  it('a page is refused whatever it is called', async () => {
    const a = await call('', {
      method: 'POST',
      body: '<script>1</script>',
      headers: { 'x-who': '1', 'x-filename': 'a.png' },
    })
    expect(a.status).toBe(415)
    expect(readdirSync(join(dir, 'in'))).toEqual([])
  })
  it('a link takes one file and closes', async () => {
    const { url } = await oneTimeLink(deps, '1')
    expect((await call(near(url), { method: 'PUT', body: png })).status).toBe(
      200
    )
    expect((await call(near(url), { method: 'PUT', body: png })).status).toBe(
      403
    )
  })
  it('a key puts and lists its own, makes no keys, deletes nothing and can be closed', async () => {
    const { key } = await call('/keys?label=phone', {
      method: 'POST',
      headers: { 'x-who': '2' },
    })
    const h = { 'x-upload-key': key }
    const a = await call('', { method: 'POST', body: png, headers: h })
    expect(a.status).toBe(200)
    expect(
      (await call('', { headers: h })).files.map((f: any) => f.id)
    ).toEqual([a.id])
    expect((await call('/keys', { method: 'POST', headers: h })).status).toBe(
      403
    )
    expect(
      (await call(`/${a.id}`, { method: 'DELETE', headers: h })).status
    ).toBe(405)
    expect(
      (await call(`/${a.id}`, { method: 'DELETE', headers: { 'x-who': '1' } }))
        .status
    ).toBe(404)
    const { keys } = await call('/keys', { headers: { 'x-who': '2' } })
    await call(`/keys?id=${keys[0].id}`, {
      method: 'DELETE',
      headers: { 'x-who': '2' },
    })
    expect((await call('', { headers: h })).status).toBe(401)
  })
  it('a file comes in parts, only to the person who began it', async () => {
    const one = (await putPart(deps, '1', {
      n: 0,
      data: png.subarray(0, 100).toString('base64'),
      last: false,
    })) as any
    await expect(
      putPart(deps, '2', { upload: one.upload, n: 1, data: 'AAAA', last: true })
    ).rejects.toThrow('no such upload')
    const done = (await putPart(deps, '1', {
      upload: one.upload,
      name: 'parts',
      n: 1,
      data: png.subarray(100).toString('base64'),
      last: true,
    })) as any
    expect(done).toMatchObject({ name: 'parts.png', size: png.length })
    expect(readdirSync(join(dir, 'parts'))).toEqual([])
  })
  it('a file comes by an outside address', async () => {
    expect(
      (await putFromUrl(deps, '1', 'https://example.com/a/pic.jpeg')).name
    ).toBe('pic.png')
  })
})
