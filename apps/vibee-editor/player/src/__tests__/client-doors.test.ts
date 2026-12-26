import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  DOOR_IDS,
  doorOf,
  doorOfStart,
  doorStart,
} from '../../../packages/vibee-atoms/src/welcome-doors'

/** The files clients serve from their own apps: public/door/<id>.html. */
const file = (id: string) => join(__dirname, `../../public/door/${id}.html`)

describe('the one-file doors', () => {
  for (const id of DOOR_IDS.filter(d => d !== 't27')) {
    it(`${id}: says what welcome-doors.t27 says and leads to its own start`, () => {
      expect(existsSync(file(id))).toBe(true)
      const html = readFileSync(file(id), 'utf8')
      const json = html.match(/window\.T27_DOOR=(\{.*\})<\/script>/)?.[1]
      const data = JSON.parse(json ?? '{}')
      const door = doorOf(id)
      for (const l of ['en', 'ru'] as const) {
        expect(data.say[l].title).toBe(door.title[l])
        expect(data.say[l].slides.map((s: { text: string }) => s.text)).toEqual(
          expect.arrayContaining([door.lead[l], ...door.lines.map(x => x[l])])
        )
      }
      expect(data.start).toBe(
        `https://t.me/t27ai_bot?startapp=${doorStart(id)}`
      )
      expect(doorOfStart(doorStart(id))).toBe(id)
    })
  }
})
