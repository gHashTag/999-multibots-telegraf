import { describe, expect, it } from 'vitest'
import { braid, rosette } from './guilloche'

describe('the engraving of a passport', () => {
  it('is the same for one number and another for the next', () => {
    expect(rosette('T27-B2Q3-1HC8')).toEqual(rosette('T27-B2Q3-1HC8'))
    expect(rosette('T27-B2Q3-1HC8')).not.toEqual(rosette('T27-B2Q3-1HC9'))
    expect(braid('T27-B2Q3-1HC8', 100, 10)).not.toEqual(
      braid('T27-B2Q3-1HC9', 100, 10)
    )
  })
  it('leaves the middle open for the face and stays in its circle', () => {
    for (const number of ['T27-B2Q3-1HC8', 'T27-YWCD-VGCK', 'T27-0000-0000'])
      for (const line of rosette(number))
        for (const pair of line.slice(1, -1).split('L')) {
          const [x, y] = pair.split(' ').map(Number)
          expect(Math.hypot(x, y)).toBeGreaterThan(55)
          expect(Math.hypot(x, y)).toBeLessThan(100)
        }
  })
})
