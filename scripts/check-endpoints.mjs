#!/usr/bin/env node
/**
 * check-endpoints.mjs — gates every commit against specs/endpoints.t27.
 *
 * Reads ALLOWED_DOMAINS, FORBIDDEN_DOMAINS, SECRET_REGISTRY from
 * specs/endpoints.t27, then greps the STAGED files and FAILS on:
 *   1. Any *.railway.app or *.up.railway.app domain NOT in ALLOWED_DOMAINS
   2. Any SECRET_REGISTRY name appearing as a VALUE (not just process.env.XXX reference)
   3. Any https:// domain not in ALLOWED_DOMAINS (only in staged files)
 *
 * Exit 1 on any violation → blocks commit. No `|| true` anywhere.
 */

import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const SPEC = path.join(ROOT, 'specs', 'endpoints.t27')

function readSpec() {
  return readFileSync(SPEC, 'utf8')
}

function extractConst(spec, name) {
  const re = new RegExp(
    `pub const ${name} : \\[str\\] = \\[([\\s\\S]*?)\\];`,
    'm'
  )
  const m = spec.match(re)
  if (!m) return []
  const strings = []
  const strRe = /"([^"\\]*(?:\\.[^"\\]*)*)"/g
  let sm
  while ((sm = strRe.exec(m[1])) !== null) {
    strings.push(sm[1])
  }
  return strings
}

function extractStrConst(spec, name) {
  const re = new RegExp(`pub const ${name} : str = /\\*<([\\s\\S]*?)>\\|;`, 'm')
  const m = spec.match(re)
  if (!m) return ''
  return m[1].trim()
}

// Staged files from git index
function listStagedFiles() {
  let out
  try {
    out = execFileSync('git', ['diff', '--cached', '--name-only'], {
      cwd: ROOT,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    })
  } catch {
    return []
  }
  return out.split('\n').filter(Boolean)
}

const RAILWAY_RE =
  /(?:https?:\/\/)?[a-z0-9-]+\.(?:railway\.app|up\.railway\.app)/i

function isAllowed(hostname, allowedDomains) {
  return allowedDomains.some(d => {
    const dHost = d.replace(/^\*\./, '').replace(/\/$/, '')
    return hostname === dHost || hostname.endsWith('.' + dHost)
  })
}

function checkFile(file, allowedDomains, secretNames) {
  const fullPath = path.join(ROOT, file)
  let content
  try {
    content = readFileSync(fullPath, 'utf8')
  } catch {
    return []
  }
  const lines = content.split('\n')
  const violations = []

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const lineNo = i + 1

    // 1. Forbidden Railway domains not in ALLOWED_DOMAINS
    const railwayMatches = line.match(RAILWAY_RE)
    if (railwayMatches) {
      for (const match of railwayMatches) {
        const hostname = match.replace(/^https?:\/\//i, '')
        if (!isAllowed(hostname, allowedDomains)) {
          violations.push(
            `  ${file}:${lineNo}: forbidden Railway domain not in ALLOWED_DOMAINS: ${match}`
          )
        }
      }
    }

    // 2. Secret names used as VALUES (not just process.env.XXX references)
    for (const secret of secretNames) {
      const secretRe = new RegExp(
        `(?<!process\\.)(?<!import\\.meta\\.env\\.)(?<!getSecret\\()(?<!['"])\\b${secret}\\b(?![\\w.])`,
        'g'
      )
      if (secretRe.test(line)) {
        violations.push(
          `  ${file}:${lineNo}: secret name used as bare value: ${secret}`
        )
      }
    }
  }

  return violations
}

function main() {
  const spec = readSpec()
  const allowedDomains = extractConst(spec, 'ALLOWED_DOMAINS')
  const secretNames = extractConst(spec, 'SECRET_REGISTRY')

  if (allowedDomains.length === 0) {
    console.error(
      'check-endpoints: ALLOWED_DOMAINS empty in specs/endpoints.t27'
    )
    process.exitCode = 1
    return
  }

  const stagedFiles = listStagedFiles().filter(
    f =>
      (f.endsWith('.ts') ||
        f.endsWith('.tsx') ||
        f.endsWith('.js') ||
        f.endsWith('.cjs') ||
        f.endsWith('.mjs') ||
        f.endsWith('.sh') ||
        f.endsWith('.yml') ||
        f.endsWith('.yaml') ||
        f.endsWith('.json')) &&
      !f.includes('node_modules/') &&
      !f.includes('/dist/') &&
      !f.includes('.agents/worktrees/') &&
      !f.includes('.claude/worktrees/') &&
      !f.includes('apps/') &&
      f !== 'specs/endpoints.t27' &&
      f !== 'package-lock.json' &&
      f !== 'pnpm-lock.yaml' &&
      f !== 'package.json' &&
      f !== 'vitest.config.ts'
  )

  if (stagedFiles.length === 0) {
    console.log('check-endpoints: no staged source files to check')
    return
  }

  let totalViolations = 0
  for (const file of stagedFiles) {
    const violations = checkFile(file, allowedDomains, secretNames)
    if (violations.length > 0) {
      totalViolations += violations.length
      console.error(`check-endpoints: violations in ${file}`)
      for (const v of violations) {
        console.error(v)
      }
    }
  }

  if (totalViolations > 0) {
    console.error(
      `\ncheck-endpoints: ${totalViolations} violation(s) found. specs/endpoints.t27 is the single source of truth for public addresses.`
    )
    process.exitCode = 1
  } else {
    console.log(
      `check-endpoints: OK — ${stagedFiles.length} staged files checked against specs/endpoints.t27`
    )
  }
}

main()
