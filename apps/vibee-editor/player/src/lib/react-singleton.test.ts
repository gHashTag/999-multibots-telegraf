import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// Regression guard for the duplicate-React root cause:
// "Cannot read properties of null (reading 'useContext')" / "Invalid hook call"
// happened because @vibee/atoms did not declare React as a peer (it silently
// bound the hoisted root copy 19.2.1 while the app/@remotion/player use 19.2.3)
// and the player optimizer did not force the react subpaths onto one copy.
const playerDir = resolve(__dirname, '../..')
const atomsPkg = JSON.parse(
  readFileSync(
    resolve(playerDir, '../packages/vibee-atoms/package.json'),
    'utf8'
  )
)
const viteCfg = readFileSync(resolve(playerDir, 'vite.config.ts'), 'utf8')

describe('single React in the player graph (preventive)', () => {
  it('declares react/react-dom as peerDependencies of @vibee/atoms', () => {
    expect(atomsPkg.peerDependencies.react).toBeTruthy()
    expect(atomsPkg.peerDependencies['react-dom']).toBeTruthy()
  })
  it('forces the react subpaths onto the player copy (alias + dedupe)', () => {
    expect(viteCfg).toContain("'react/jsx-runtime'")
    expect(viteCfg).toContain("'react/jsx-dev-runtime'")
    expect(viteCfg).toContain("'react-dom/client'")
    expect(viteCfg).toMatch(/dedupe\s*:/)
  })
})
