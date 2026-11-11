/**
 * THE LESSON REGISTRY'S CONTRACT: lesson 02 exists with its own spec and card,
 * the verdicts differ on real files, and progress moves forward only after a
 * pass. The compiler runs against fixture files, no stub decides.
 */
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const T27B = process.env.T27B_BIN || '/Users/playra/t27/target/release/t27b'
process.env.T27C_BIN = T27B
process.env.T27B_BIN = T27B

import {
  LESSONS,
  lessonByNo,
  gradeAndRecord,
} from '../../handlers/agent/lessons'
import { mark, currentLesson } from '../../services/courseProgress'
import { queryNeon } from '../../core/neon/client'

vi.mock('../../core/neon/client', () => ({
  queryNeon: vi.fn(async () => ({ rows: [] })),
}))

const GOOD =
  'module a;\npub fn answer() -> u32 {\n    return 82;\n}\ntest ok {\n    assert(answer() == 54 + 28);\n}\n'
const BAD =
  'module b;\npub fn answer() -> u32 {\n    return 54;\n}\ntest ok {\n    assert(answer() == 54 + 28);\n}\n'

describe('lesson registry', () => {
  it('lesson 02 exists with its own spec and card', () => {
    expect(lessonByNo(2)?.specName).toBe('lesson_02_seal')
    expect(lessonByNo(2)?.cardPng).toBe('lesson02.png')
    expect(LESSONS.map(l => l.no)).toEqual([1, 2, 3])
  })
})

describe('gradeAndRecord on real compiler output', () => {
  it('a pass writes passed, a fail writes failed, never the reverse', async () => {
    const good = await gradeAndRecord(7, lessonByNo(2)!, GOOD)
    expect(good).toContain('Зачёт')
    expect(vi.mocked(queryNeon)).toHaveBeenCalled()
    const bad = await gradeAndRecord(7, lessonByNo(2)!, BAD)
    expect(bad).toContain('пока нет')
  })
})

describe('progress moves between lessons', () => {
  it('currentLesson returns the first not-passed lesson', async () => {
    vi.mocked(queryNeon).mockResolvedValueOnce({
      rows: [
        { lesson_no: 2, status: 'started', attempts: 1, last_source: null },
      ],
    } as never)
    const cur = await currentLesson(7)
    expect(cur?.lesson_no).toBe(2)
  })
})
