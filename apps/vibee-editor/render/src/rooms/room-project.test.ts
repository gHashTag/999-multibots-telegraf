import { describe, expect, it } from 'vitest'
import { cleanRoomProject, roomProjectWrites } from './rooms'

/** automation/room-project.t27: one safe project per room and Builder's writes. */
describe('the project of a room', () => {
  it('takes small text files with safe paths and keeps the entry', () => {
    const ok = cleanRoomProject(
      { 'index.html': '<h1>hi</h1>', 'app.js': '1' },
      'index.html'
    )
    expect(ok).toEqual({
      entry: 'index.html',
      files: { 'index.html': '<h1>hi</h1>', 'app.js': '1' },
    })
  })
  it('refuses a way out of the project and a missing entry', () => {
    expect(cleanRoomProject({ '../x': 'x' })).toBeNull()
    expect(cleanRoomProject({ '/etc/passwd': 'x' })).toBeNull()
    expect(cleanRoomProject({ 'a..b': 'x' })).toBeNull()
    expect(cleanRoomProject({ 'app.js': 'x' }, 'app.js')).toBeNull()
    expect(
      cleanRoomProject({ 'index.html': '<h1>x</h1>', 'app.js': 'x' }, 'app.js')
    ).toMatchObject({ entry: 'index.html' })
    expect(cleanRoomProject({ 'index.html': 5 })).toBeNull()
    expect(cleanRoomProject([])).toBeNull()
  })
  it('reads the fenced files Builder wrote, and no others', () => {
    const answer = [
      'Here it is.',
      '```room-project path=index.html',
      '<h1>Room</h1>',
      '```',
      '```room-project path=../secret',
      'no',
      '```',
      '```js',
      'not a project file',
      '```',
    ].join('\n')
    expect(roomProjectWrites(answer)).toEqual([
      { path: 'index.html', text: '<h1>Room</h1>' },
    ])
  })
})

describe('a room project keeps only web text files', () => {
  it('refuses scripts, binaries and a path out of the project', () => {
    expect(
      cleanRoomProject({ 'index.html': '<h1>x</h1>', 'run.sh': 'rm -rf' })
    ).toBeNull()
    expect(
      cleanRoomProject({ 'index.html': '<h1>x</h1>', 'app.exe': 'MZ' })
    ).toBeNull()
    expect(
      cleanRoomProject({ 'index.html': '<h1>x</h1>', 'a.min.js': '1' })
    ).not.toBeNull()
    expect(cleanRoomProject({ 'sub/../index.html': '<h1>x</h1>' })).toBeNull()
    expect(cleanRoomProject({ '/tmp/index.html': '<h1>x</h1>' })).toBeNull()
  })
  it('Builder cannot write an unlisted extension or climb out', () => {
    const answer = [
      '```room-project path=run.sh',
      'rm -rf /',
      '```',
      '```room-project path=../index.html',
      'no',
      '```',
      '```room-project path=styles.css',
      'h1 { color: #f8f8f8 }',
      '```',
    ].join('\n')
    expect(roomProjectWrites(answer)).toEqual([
      { path: 'styles.css', text: 'h1 { color: #f8f8f8 }' },
    ])
  })
})
