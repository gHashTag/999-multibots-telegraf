import { describe, expect, it } from 'vitest'
import {
  defaultProject,
  documentFor,
  projectFileOk,
  projectPathOk,
} from './roomProject'

describe('the project of a room, in the player', () => {
  it('starts as a page that wears the T27 UI Kit tokens', () => {
    const p = defaultProject('Builder')
    expect(p.entry).toBe('index.html')
    expect(p.files['index.html']).toContain('#000000')
    expect(p.files['index.html']).toContain('44px')
    expect(documentFor(p)).toContain('Builder')
  })
  it('inlines the css and js of the room project into the preview', () => {
    const html = documentFor({
      entry: 'index.html',
      files: {
        'index.html':
          '<link rel="stylesheet" href="styles.css"><script src="app.js"></script><h1>x</h1>',
        'styles.css': 'h1{color:#f8f8f8}',
        'app.js': 'console.log(1)',
      },
    })
    expect(html).not.toContain('href="styles.css"')
    expect(html).not.toContain('src="app.js"')
    expect(html).toContain('<style>h1{color:#f8f8f8}</style>')
    expect(html).toContain('<script>console.log(1)</script>')
  })
  it('keeps every file inside the project', () => {
    expect(projectPathOk('index.html')).toBe(true)
    expect(projectPathOk('css/app.css')).toBe(true)
    expect(projectPathOk('../x')).toBe(false)
    expect(projectPathOk('/x')).toBe(false)
    expect(projectPathOk('a//b')).toBe(false)
  })
})

describe('the preview of a room project is fenced', () => {
  it('wears a CSP that blocks the network and keeps only inline code', () => {
    const html = documentFor(defaultProject('Builder'))
    expect(html).toContain('http-equiv="Content-Security-Policy"')
    expect(html).toContain("default-src 'none'")
    expect(html).toContain("connect-src 'none'")
  })
  it('accepts only web text files of the T27 UI Kit pages', () => {
    expect(projectFileOk('index.html')).toBe(true)
    expect(projectFileOk('styles.css')).toBe(true)
    expect(projectFileOk('app.js')).toBe(true)
    expect(projectFileOk('run.sh')).toBe(false)
    expect(projectFileOk('app.exe')).toBe(false)
    expect(projectFileOk('../index.html')).toBe(false)
  })
})
