import { afterEach, describe, expect, it } from 'vitest'
import { scriptOf, shouldReload, somethingAtRisk } from './freshApp'

afterEach(() => {
  document.body.innerHTML = ''
  delete document.body.dataset.busy
})

describe('the app notices a newer build', () => {
  it('reads the name of the script from the page', () => {
    expect(
      scriptOf('<script type="module" src="/assets/index-Ab_1-x.js"></script>')
    ).toBe('index-Ab_1-x.js')
    expect(scriptOf('<html></html>')).toBeNull()
  })
  it('reloads once for a newer script, never in a circle', () => {
    expect(shouldReload('a.js', 'b.js', null)).toBe(true)
    expect(shouldReload('a.js', 'a.js', null)).toBe(false)
    expect(shouldReload('a.js', 'b.js', 'b.js')).toBe(false)
    expect(shouldReload('a.js', null, null)).toBe(false)
  })
  it('keeps the words a person has not sent', () => {
    document.body.innerHTML = '<textarea></textarea>'
    expect(somethingAtRisk(document)).toBe(false)
    document.querySelector('textarea')!.value = 'half a thought'
    expect(somethingAtRisk(document)).toBe(true)
  })
})
