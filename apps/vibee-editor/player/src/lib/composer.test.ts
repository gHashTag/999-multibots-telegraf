import { describe, expect, it } from 'vitest'
import { COMMANDS, commandIn, commandsFor } from './composer'

describe('the commands of the field', () => {
  it('"/" offers every choice of the lists, a letter narrows them', () => {
    expect(commandsFor('/', true)).toHaveLength(COMMANDS.length)
    expect(commandsFor('/d', true).map(x => x.id)).toEqual(['deck', 'dsh'])
    expect(commandsFor('/deck x', true)).toEqual([])
    expect(commandsFor('a/', true)).toEqual([])
  })
  it('what works on the server is offered to its owner only', () => {
    expect(commandsFor('/', false).map(x => x.id)).toEqual([
      'task',
      'deck',
      'reel',
      'face',
      'tri',
    ])
    expect(commandIn('/god ship it', false)).toBeNull()
    expect(commandIn('/web read t27.ai', false)).toBeNull()
    expect(commandIn('/web read t27.ai', true)).toMatchObject({
      command: { make: 'web' },
      rest: 'read t27.ai',
    })
  })
  it('a whole command and a space is taken, the rest stays the line', () => {
    expect(commandIn('/reel one spec', true)).toMatchObject({
      command: { make: 'reel' },
      rest: 'one spec',
    })
    expect(commandIn('/start ', true)).toBeNull()
  })
})
