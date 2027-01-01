import { describe, expect, it } from 'vitest'
import * as SPEC from './room-project.gen'

describe('room-project.t27, its own tests', () => {
  it('one room holds its own project and the preview knows the entry', () => {
    expect(SPEC.ENTRY).toBe('index.html')
    expect(SPEC.ROUTE).toBe('project')
    expect(SPEC.FENCE).toBe('room-project')
    expect(SPEC.DEFAULT_ENTRY).toBe('index.html')
  })
  it('a room project holds only web text files and keeps its last versions', () => {
    expect(SPEC.EXTS).toHaveLength(6)
    expect(SPEC.EXTS[0]).toBe('html')
    expect(SPEC.HISTORY_KEEP).toBeGreaterThanOrEqual(10)
    expect(SPEC.PREVIEW_CSP.length).toBeGreaterThan(0)
  })
  it('a project is bounded so one request cannot become a memory problem', () => {
    expect(SPEC.FILES_MAX).toBeGreaterThanOrEqual(8)
    expect(SPEC.TOTAL_BYTES_MAX).toBeGreaterThanOrEqual(SPEC.FILE_BYTES_MAX)
    expect(SPEC.BODY_BYTES).toBeGreaterThan(SPEC.TOTAL_BYTES_MAX)
    expect(SPEC.PATH_MAX).toBeGreaterThanOrEqual(32)
  })
  it('the default page template carries the escaped room name', () => {
    expect(typeof SPEC.DEFAULT_INDEX_HTML).toBe('string')
    expect(SPEC.DEFAULT_INDEX_HTML.length).toBeGreaterThan(0)
    expect(SPEC.DEFAULT_INDEX_HTML).toContain('{name}')
    expect(SPEC.DEFAULT_INDEX_HTML).toContain('kit-primary')
    expect(SPEC.DEFAULT_INDEX_HTML).not.toContain('"')
  })
  it('the preview page is the T27 UI Kit in black, white and grey', () => {
    expect(SPEC.BG).toBe('#000000')
    expect(SPEC.TOUCH_PX).toBeGreaterThanOrEqual(44)
    expect(SPEC.PILL_PX).toBeGreaterThan(SPEC.TOUCH_PX)
  })
})
