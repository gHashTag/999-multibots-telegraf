import { describe, expect, it } from 'vitest'
import { managerRefusal, managersOf } from '../browser/manager-gate'
import * as SPEC from './browser-gate.gen'

const list = managersOf({ [SPEC.LIST_SETTING]: ' 144022504, nobody, 777888 ' })

describe('browser-gate.t27, its own tests', () => {
  it('a session of the app is as good as a signature', () => {
    // Both come as one id: personIdentity proves the person, this file the list.
    expect(SPEC.PERSON_DOORS).toEqual(['signature', 'session'])
    expect(managerRefusal('144022504', false, list)).toBeNull()
  })
  it('no list opens to nobody', () => {
    expect(SPEC.EMPTY_LIST_OPENS).toBe(false)
    expect([...list]).toEqual(['144022504', '777888'])
    expect(managersOf({}).size).toBe(0)
    expect(managerRefusal('144022504', false, managersOf({}))?.status).toBe(403)
  })
  it('an unknown person signs in and a known one is told no', () => {
    expect(managerRefusal(null, false, list)?.status).toBe(SPEC.STATUS_UNKNOWN)
    const no = managerRefusal('999999', false, list)
    expect(no?.status).toBe(SPEC.STATUS_CLOSED)
    expect(no?.body.code).toBe('not_a_manager')
    expect(managerRefusal(null, true, managersOf({}))).toBeNull()
  })
})
