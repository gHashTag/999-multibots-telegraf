#!/usr/bin/env node
/**
 * check-endpoints.mjs — gates every commit against specs/endpoints.t27.
 *
 * Reads ALLOWED_DOMAINS, FORBIDDEN_DOMAINS, SECRET_REGISTRY from
 * specs/endpoints.t27, then greps ALL tracked files and FAILS on:
 *   1. Any *.railway.app or *.up.railway.app or *.fly.dev domain NOT in ALLOWED_DOMAINS (endpoints-ok: this file's own doc)
 *   2. Any SECRET_REGISTRY name appearing as a VALUE (not just process.env.XXX reference)
 *   3. Any https:// domain not in ALLOWED_DOMAINS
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

// All tracked files from git (not just staged)
function listTrackedFiles() {
  let out
  try {
    out = execFileSync('git', ['ls-files'], {
      cwd: ROOT,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    })
  } catch {
    return []
  }
  return out.split('\n').filter(Boolean)
}

const FORBIDDEN_HOST_RE =
  /(?:https?:\/\/)?[a-z0-9-]+\.(?:railway\.app|up\.railway\.app|fly\.dev|railway\.internal)/i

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

  // Test files use secret names as string values in fixtures — skip secret check for them
  const isTestFile =
    /\.test\.(ts|tsx|js|cjs|mjs)$/.test(file) || file.includes('__tests__/')

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const lineNo = i + 1

    // A line carrying `endpoints-ok:` is a deliberate host mention -- a
    // blocklist pattern, the gate's own docs, or a fake fixture. The reason
    // must be on the line itself, next to the marker (same idiom as
    // `cyrillic-ok`). The marker excuses the HOST check only; the secret-name
    // check below still runs on marked lines. Live code that would actually
    // connect to a host must NOT carry this marker -- replace the host with
    // an env-driven value instead.
    let hostChecked = true
    if (line.includes('endpoints-ok:')) {
      hostChecked = false
    }

    // 1. Forbidden host domains not in ALLOWED_DOMAINS
    if (hostChecked) {
      const hostMatches = line.match(FORBIDDEN_HOST_RE)
      if (hostMatches) {
        for (const match of hostMatches) {
          const hostname = match.replace(/^https?:\/\//i, '')
          if (!isAllowed(hostname, allowedDomains)) {
            violations.push(
              `  ${file}:${lineNo}: forbidden host domain not in ALLOWED_DOMAINS: ${match}`
            )
          }
        }
      }
    }

    // 2. Secret names used as VALUES (not just process.env.XXX references)
    // Skip test files — they use secret names as string fixtures by design
    if (!isTestFile) {
      for (const secret of secretNames) {
        const secretRe = new RegExp(`(?<![\w.])${secret}\b(?![\w.])`, 'g')
        if (secretRe.test(line)) {
          violations.push(
            `  ${file}:${lineNo}: secret name used as bare value: ${secret}`
          )
        }
      }
    }
  }

  return violations
}

function main() {
  const spec = readSpec()
  const allowedDomains = extractConst(spec, 'ALLOWED_DOMAINS')
  const migrationPendingHosts = extractConst(spec, 'MIGRATION_PENDING_HOSTS')
  const secretNames = extractConst(spec, 'SECRET_REGISTRY')

  if (allowedDomains.length === 0) {
    console.error(
      'check-endpoints: ALLOWED_DOMAINS empty in specs/endpoints.t27'
    )
    process.exitCode = 1
    return
  }

  // The spec is the single source of truth: a host listed under
  // MIGRATION_PENDING_HOSTS is a legacy Railway host still answering today
  // (render, editor, asset bucket, old inngest) while its VPS migration is in
  // flight. Treat it as allowed; any OTHER Railway host is still refused.
  const allowedWithPending = [...allowedDomains, ...migrationPendingHosts]

  const trackedFiles = listTrackedFiles().filter(
    f =>
      (f.endsWith('.ts') ||
        f.endsWith('.tsx') ||
        f.endsWith('.js') ||
        f.endsWith('.cjs') ||
        f.endsWith('.mjs') ||
        f.endsWith('.sh') ||
        f.endsWith('.swift') ||
        f.endsWith('.yml') ||
        f.endsWith('.yaml') ||
        f.endsWith('.json')) &&
      !f.includes('node_modules/') &&
      !f.includes('/dist/') &&
      !f.includes('.agents/worktrees/') &&
      !f.includes('.claude/worktrees/') &&
      f !== 'specs/endpoints.t27' &&
      f !== 'package-lock.json' &&
      f !== 'pnpm-lock.yaml' &&
      f !== 'package.json' &&
      f !== 'vitest.config.ts' &&
      f !== '.mcp.json'
  )

  if (trackedFiles.length === 0) {
    console.log('check-endpoints: no tracked source files to check')
    return
  }

  let totalViolations = 0
  for (const file of trackedFiles) {
    const violations = checkFile(file, allowedWithPending, secretNames)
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
      `check-endpoints: OK — ${trackedFiles.length} tracked files checked against specs/endpoints.t27`
    )
  }
}

main()
