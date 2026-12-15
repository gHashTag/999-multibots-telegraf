import { describe, it, expect } from 'vitest'
import { SPLIT_COMPOSITION, VERSION } from './template-select.gen'
import { isSplit, selectionMode } from './template-select.logic'

describe('template-select', () => {
  it('the split canon composes in the editor', () => {
    expect(isSplit(SPLIT_COMPOSITION, SPLIT_COMPOSITION)).toBe(true)
    expect(isSplit('NoirReel', SPLIT_COMPOSITION)).toBe(false)
    expect(selectionMode(true, true)).toBe('split')
  })

  it('a non-split server canon is a read-only server preview', () => {
    expect(isSplit('NoirReel', SPLIT_COMPOSITION)).toBe(false)
    expect(selectionMode(true, false)).toBe('server_preview')
    expect(selectionMode(true, false)).not.toBe('split')
  })

  it('a local template is not a server canon and composes', () => {
    expect(selectionMode(false, false)).toBe('split')
  })

  it('the version is the last dated note', () => {
    expect(VERSION).toBe(1)
  })
})
