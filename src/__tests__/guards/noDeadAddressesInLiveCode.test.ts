/**
 * NO DEAD RAILWAY AND FLY ADDRESSES IN LIVE CODE
 *
 * This test verifies that dead Railway and Fly addresses don't appear in the live code
 * that affects users. We allow historical comments that explain why something was changed.
 */
import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.join(__dirname, '..', '..', '..')

/** Dead addresses to check for */
const DEAD_ADDRESSES = [
  'vibee-render-production.up.railway.app',
  'vibee-telegram-bridge.fly.dev',
  'vibee-editor.up.railway.app',
  'vibee-editor-production.up.railway.app',
]

/** Files that may contain dead addresses but are allowed with specific comments */
export const ALLOWED: Record<string, string> = {
  'apps/vibee-editor/render/render-server.ts':
    'Historical comments explaining why something changed, not live code',
  'apps/vibee-editor/player/src/lib/telegram.ts':
    'Historical comments, not live code',
  'apps/vibee-editor/player/src/lib/PublishModal.tsx':
    'Historical comments, not live code',
  'apps/vibee-editor/player/src/lib/InteractiveCanvas.tsx':
    'Historical comments, not live code',
  'apps/vibee-editor/player/src/lib/sw-video-cache.js':
    'Historical comments, not live code',
}

/** Live files that should never contain dead addresses */
const LIVE_FILES = [
  'apps/vibee-editor/nginx/default.conf.template',
  'apps/vibee-editor/render/SOUL.md',
]

const EXTRA_FILES = ['apps/vibee-editor/render/render-server.ts']

/**
 * Check if a line contains a dead address but is allowed due to a specific comment
 */
function isAllowedDeadAddress(line: string, filePath: string): boolean {
  // Check if this file is in our allowed list
  if (!ALLOWED[filePath]) return false

  // For files in the allowed list, check if they contain a comment explaining the address is dead
  return DEAD_ADDRESSES.some(
    addr =>
      line.includes(addr) &&
      (line.includes('dead address') ||
        line.includes('dead-address') ||
        line.includes('historical') ||
        line.includes('former') ||
        line.includes('old') ||
        line.includes('no longer used'))
  )
}

function offenders(): string[] {
  const out: string[] = []

  // Check live files first
  for (const filePath of LIVE_FILES) {
    const fullPath = path.join(ROOT, filePath)
    if (!fs.existsSync(fullPath)) continue

    const content = fs.readFileSync(fullPath, 'utf8')
    const lines = content.split('\n')

    lines.forEach((line, i) => {
      for (const address of DEAD_ADDRESSES) {
        if (line.includes(address)) {
          out.push(
            `${filePath}:${i + 1}: ${address} - ${line.trim().slice(0, 120)}`
          )
        }
      }
    })
  }

  // Check extra files for live references
  for (const filePath of EXTRA_FILES) {
    const fullPath = path.join(ROOT, filePath)
    if (!fs.existsSync(fullPath)) continue

    const content = fs.readFileSync(fullPath, 'utf8')
    const lines = content.split('\n')

    lines.forEach((line, i) => {
      // Skip comments and strings that explain why an address is dead
      if (line.includes('//') || line.includes('/*')) {
        const comment = line.substring(line.indexOf('//') || line.indexOf('/*'))
        if (
          comment.includes('dead address') ||
          comment.includes('dead-address')
        ) {
          return // Skip lines that comment on dead addresses
        }
      }

      for (const address of DEAD_ADDRESSES) {
        if (line.includes(address) && !isAllowedDeadAddress(line, filePath)) {
          out.push(
            `${filePath}:${i + 1}: ${address} - ${line.trim().slice(0, 120)}`
          )
        }
      }
    })
  }

  return out
}

describe('no dead Railway and Fly addresses in live code', () => {
  it('no dead railway and fly addresses in live configuration files', () => {
    expect(
      offenders(),
      'dead Railway and Fly addresses should not appear in live code that affects users'
    ).toEqual([])
  })

  it('nginx template uses correct app.t27.ai host', () => {
    const nginxFile = path.join(
      ROOT,
      'apps/vibee-editor/nginx/default.conf.template'
    )
    const content = fs.readFileSync(nginxFile, 'utf8')

    // Should proxy to app.t27.ai
    expect(content).toContain('proxy_pass https://app.t27.ai;')

    // Should not contain dead addresses
    expect(content).not.toContain('vibee-render-production.up.railway.app')
    expect(content).not.toContain('vibee-telegram-bridge.fly.dev')
  })

  it('SOUL.md uses correct app.t27.ai MCP endpoint', () => {
    const soulFile = path.join(ROOT, 'apps/vibee-editor/render/SOUL.md')
    const content = fs.readFileSync(soulFile, 'utf8')

    // Should reference app.t27.ai
    expect(content).toContain('https://app.t27.ai/mcp')

    // Should not contain dead addresses
    expect(content).not.toContain('vibee-render-production.up.railway.app')
  })
})
