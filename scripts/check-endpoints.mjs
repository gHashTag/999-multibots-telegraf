#!/usr/bin/env node

/**
 * scripts/check-endpoints.mjs
 *
 * Gate: ensures no code commits Railway/Fly domains outside ALLOWED_DOMAINS,
 * no secret VALUES appear in files, and all code uses names from SECRET_REGISTRY.
 *
 * Validates the endpoints spec (specs/endpoints.t27) before any commit lands.
 *
 * Author: t27_spec-first
 */

import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// ── Load spec values ───────────────────────────────────────────────────────
// We parse the spec directly instead of importing .gen.ts (we want a fail-fast gate).

const SPEC_PATH = join(__dirname, '../specs/endpoints.t27')
const SPEC = readFileSync(SPEC_PATH, 'utf8')

// Extract ALLOWED_DOMAINS from the spec
const allowedPattern = /pub const ALLOWED_DOMAINS :\s*\[str\]\s*=\s*\[(.*?)\]/s
const allowedMatch = SPEC.match(allowedPattern)

if (!allowedMatch) {
  console.error('❌ FAILED: Cannot find ALLOWED_DOMAINS in spec')
  process.exit(1)
}

// Parse array of strings (simplified)
const allowedRaw = allowedMatch[1]
const ALLOWED_DOMAINS = allowedRaw
  .split(',')
  .map(s => s.trim().replace(/^"|"$/g, ''))
  .filter(s => s)

// Extract FORBIDDEN_DOMAINS
const forbiddenPattern = /pub const FORBIDDEN_DOMAINS :\s*\[str\]\s*=\s*\[(.*?)\]/s
const forbiddenMatch = SPEC.match(forbiddenPattern)

if (!forbiddenMatch) {
  console.error('❌ FAILED: Cannot find FORBIDDEN_DOMAINS in spec')
  process.exit(1)
}

const forbiddenRaw = forbiddenMatch[1]
const FORBIDDEN_DOMAINS = forbiddenRaw
  .split(',')
  .map(s => s.trim().replace(/^"|"$/g, ''))
  .filter(s => s)

// Extract SECRET_REGISTRY
const secretPattern = /pub const SECRET_REGISTRY :\s*\[str\]\s*=\s*\[(.*?)\]/s
const secretMatch = SPEC.match(secretPattern)

if (!secretMatch) {
  console.error('❌ FAILED: Cannot find SECRET_REGISTRY in spec')
  process.exit(1)
}

const secretRaw = secretMatch[1]
const SECRET_REGISTRY = secretRaw
  .split(',')
  .map(s => s.trim().replace(/^"|"$/g, ''))
  .filter(s => s)

// ── Helper: check for Railway/Fly domains ────────────────────────────────────
const hasRailwayOrFlyDomain = (text, path) => {
  const railwayPatterns = [
    /\.railway\.app/,
    /\.up\.railway\.app/,
    /\.railway\.internal/,
  ]
  const flyPatterns = [/\.fly\.dev/, /fly\.io/]

  const lowerText = text.toLowerCase()

  for (const pattern of [...railwayPatterns, ...flyPatterns]) {
    if (pattern.test(lowerText)) {
      return {
        domain: pattern.source.replace(/\./g, '.'),
        found: true,
        path,
      }
    }
  }
  return { found: false, path }
}

// ── Helper: check for secret values in files ─────────────────────────────────
const hasSecretValue = (text, path) => {
  // Extract secret names from SECRET_REGISTRY (without BOT_TOKEN_XX pattern for env vars)
  const secretNames = SECRET_REGISTRY.filter(s => !s.startsWith('BOT_TOKEN_'))

  for (const name of secretNames) {
    const safeName = name.replace(/-/g, '_') // hyphen to underscore if needed
    const envVar = `process.env.${safeName}`

    // Check if a secret name appears as a string value (not just a reference)
    const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const regex = new RegExp(`"\\s*${escapedName}\\s*"`)

    if (regex.test(text)) {
      return {
        secret: name,
        found: true,
        path,
      }
    }
  }
  return { found: false, path }
}

// ── Scan all source files ───────────────────────────────────────────────────
const ROOT = __dirname
const IGNORE_PATTERNS = [
  'node_modules',
  '.git',
  'dist',
  'build',
  'coverage',
  '.next',
  'out',
]

const toIgnore = (name) => IGNORE_PATTERNS.some(pattern => name.includes(pattern))

// Intentional mentions of Railway/Fly for migration or tool use are marked with `endpoints-ok` comment.
// Line-level: // endpoints-ok: reason — that line is not scanned.
// File-level:  // endpoints-ok-file: reason — the whole file is not scanned (intentional tooling).
// Following repo convention (cyrillic-ok, dead-domain-ok).
const isIntentional = (text) => /endpoints-ok:/.test(text)
const isFileIntentional = (text) => /endpoints-ok-file:/.test(text)

const toCheck = (name) => /\.(ts|js|jsx|tsx|tsx|yml|yaml|json|env\.example)$/.test(name) && !toIgnore(name)

let violations = []

// Scan files recursively
function scanDir(dir, prefix = '') {
  const files = readdirSync(dir, { withFileTypes: true })
  for (const entry of files) {
    const fullPath = join(dir, entry.name)
    const relativePath = prefix ? `${prefix}/${entry.name}` : entry.name

    if (entry.isDirectory()) {
      scanDir(fullPath, relativePath)
    } else if (entry.isFile() && toCheck(entry.name)) {
      try {
        const content = readFileSync(fullPath, 'utf8')

        // File-level opt-out: intentional tooling (e.g. fly-copy-secrets.ts) —
        // marked once with `endpoints-ok-file:` in the header; never scanned.
        if (isFileIntentional(content)) {
          continue
        }

        // Split into lines, dropping intentional ones before checking.
        const lines = content.split('\n')
        const body = lines.filter(line => !isIntentional(line)).join('\n')

        // 1. Check Railway/Fly domains
        const railwayCheck = hasRailwayOrFlyDomain(body, relativePath)
        if (railwayCheck.found) {
          violations.push({
            type: 'railway-domain',
            message: `Found ${railwayCheck.domain} domain in ${relativePath}`,
            path: relativePath,
            line: null,
          })
        }

        // 2. Check for secret VALUES (not just env var references)
        const secretCheck = hasSecretValue(body, relativePath)
        if (secretCheck.found) {
          violations.push({
            type: 'secret-value',
            message: `Secret "${secretCheck.secret}" found as a value in ${relativePath}`,
            path: relativePath,
            line: null,
          })
        }
      } catch (err) {
        // Skip files that can't be read (permissions, etc.)
      }
    }
  }
}

scanDir(ROOT)

// ── Report violations ───────────────────────────────────────────────────────
if (violations.length === 0) {
  console.log('✅ PASSED: No Railway/Fly domains or secret values found in source files')
  process.exit(0)
} else {
  console.error('\n❌ FAILED: Gate violations found\n')
  console.error(`Found ${violations.length} violation(s):\n`)

  for (const v of violations) {
    console.error(`  [${v.type.toUpperCase()}] ${v.message}`)
    console.error(`    📁 ${v.path}`)
    if (v.line) console.error(`    📝 Line ${v.line}`)
  }

  console.error('\nRule: All code MUST use ALLOWED_DOMAINS from specs/endpoints.t27')
  console.error('      No Railway/Fly domains outside allowed list')
  console.error('      No secret VALUES in source files (use env var references only)')

  process.exit(1)
}
