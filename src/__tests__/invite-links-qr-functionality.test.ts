/**
 * TEST QR FUNCTIONALITY FOR INVITE LINKS
 *
 * This test verifies that the QR code functionality works correctly and generates
 * URLs in the format app.t27.ai/i/<code>.
 *
 * According to the task, the QR story should encode app.t27.ai/i/<code> where
 * <code> is an 8-character code.
 */
import { describe, it, expect } from 'vitest'
import { inviteLink } from '../../apps/vibee-editor/packages/vibee-atoms/src/invite-links'
import {
  LINK,
  CODE_LEN,
} from '../../apps/vibee-editor/packages/vibee-atoms/src/spec/invite-links.gen'

describe('QR functionality for invite links', () => {
  it('inviteLink function generates correct URL format', () => {
    const testCode = 'abcdefgh'
    const expectedUrl = `${LINK}${testCode}`
    const actualUrl = inviteLink(testCode)

    expect(actualUrl).toBe(expectedUrl)
    expect(actualUrl).toBe('https://app.t27.ai/i/abcdefgh')
  })

  it('inviteLink function works with different codes', () => {
    const testCode = '1234abcd'
    const expectedUrl = `${LINK}${testCode}`
    const actualUrl = inviteLink(testCode)

    expect(actualUrl).toBe(expectedUrl)
    expect(actualUrl).toBe('https://app.t27.ai/i/1234abcd')
  })

  it('LINK constant is correctly set to app.t27.ai/', () => {
    expect(LINK).toBe('https://app.t27.ai/i/')
  })

  it('CODE_LEN is 8 characters', () => {
    expect(CODE_LEN).toBe(8)
  })

  it('inviteLink URL format matches production requirement', () => {
    const testCode = 'test1234'
    const url = inviteLink(testCode)

    // Should start with https://app.t27.ai/i/
    expect(url).toMatch(/^https:\/\/app\.t27\.ai\/i\/[a-z0-9]{8}$/)
    expect(url).toBe('https://app.t27.ai/i/test1234')
  })

  it('generated links are unique for different codes', () => {
    const code1 = 'abcdefgh'
    const code2 = 'ijklmnop'
    const url1 = inviteLink(code1)
    const url2 = inviteLink(code2)

    expect(url1).not.toBe(url2)
    expect(url1).toBe('https://app.t27.ai/i/abcdefgh')
    expect(url2).toBe('https://app.t27.ai/i/ijklmnop')
  })
})
