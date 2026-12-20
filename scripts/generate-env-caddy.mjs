#!/usr/bin/env node
/**
 * generate-env-caddy.mjs — generates .env and Caddyfile from specs/endpoints.t27.
 *
 * Reads SINGLE_SOURCE rule and ALLOWED_DOMAINS from specs/endpoints.t27,
 * then writes:
 *   - .env        : PUBLIC_BASE_URL, RENDER_BASE_URL, MINI_APP_URL, BASE_WEBHOOK_URL
 *   - Caddyfile   : reverse proxy for the Mini App and render API
 *
 * PUBLIC_BASE_URL is a placeholder the deployer sets (e.g. https://app.t27.ai
 * or https://<ip>.sslip.io on a new VPS). The generator never invents a host.
 *
 * Usage: node scripts/generate-env-caddy.mjs [--check] [--dir <deploy-dir>]
 *   --check   : only verify specs/endpoints.t27 is self-consistent, don't write
 *   --dir     : target directory (default: current working directory)
 */

import { readFileSync, existsSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const SPEC = path.join(ROOT, 'specs', 'endpoints.t27')

function readSpec() {
  return readFileSync(SPEC, 'utf8')
}

function extractSingleSource(spec) {
  // pub const SINGLE_SOURCE : str = /*< ... >|;
  const m = spec.match(/pub const SINGLE_SOURCE : str = \/\*<([\s\S]*?)>\|;/m)
  if (!m) {
    throw new Error('SINGLE_SOURCE rule not found in specs/endpoints.t27')
  }
  return m[1].trim()
}

function extractAllowedDomains(spec) {
  const re = /pub const ALLOWED_DOMAINS : \[str\] = \[([\s\S]*?)\];/m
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

function extractForbiddenDomains(spec) {
  const re = /pub const FORBIDDEN_DOMAINS : \[str\] = \[([\s\S]*?)\];/m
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

function checkSpec(spec) {
  const errors = []
  const singleSource = extractSingleSource(spec)
  if (!singleSource.includes('PUBLIC_BASE_URL')) {
    errors.push('SINGLE_SOURCE does not mention PUBLIC_BASE_URL')
  }
  if (!singleSource.includes('MINI_APP_URL')) {
    errors.push('SINGLE_SOURCE does not mention MINI_APP_URL')
  }
  if (!singleSource.includes('RENDER_BASE_URL')) {
    errors.push('SINGLE_SOURCE does not mention RENDER_BASE_URL')
  }
  if (!singleSource.includes('BASE_WEBHOOK_URL')) {
    errors.push('SINGLE_SOURCE does not mention BASE_WEBHOOK_URL')
  }
  const allowed = extractAllowedDomains(spec)
  if (allowed.length === 0) {
    errors.push('ALLOWED_DOMAINS is empty')
  }
  const forbidden = extractForbiddenDomains(spec)
  const external-hostingForbidden = forbidden.some(d => d.includes('external-hosting.app'))
  if (!external-hostingForbidden) {
    errors.push('FORBIDDEN_DOMAINS does not forbid *')
  }
  return errors
}

function generateEnv(publicBaseUrlPlaceholder) {
  const renderBaseUrl = `${publicBaseUrlPlaceholder}/api`
  const miniAppUrl = publicBaseUrlPlaceholder
  const baseWebhookUrl = `${publicBaseUrlPlaceholder}/webhook`
  return `# Generated from specs/endpoints.t27 — do not edit by hand.
# Set PUBLIC_BASE_URL to your deployment address, e.g.:
#   export PUBLIC_BASE_URL=https://app.t27.ai
#   export PUBLIC_BASE_URL=https://<ip>.sslip.io   (on a new VPS)
#
# All public addresses derive from PUBLIC_BASE_URL. No default host is allowed.
PUBLIC_BASE_URL=${publicBaseUrlPlaceholder}
RENDER_BASE_URL=${renderBaseUrl}
MINI_APP_URL=${miniAppUrl}
BASE_WEBHOOK_URL=${baseWebhookUrl}
`
}

function generateCaddyfile(publicBaseUrlPlaceholder) {
  // Extract hostname from placeholder for Caddy example
  const exampleHost = publicBaseUrlPlaceholder
    .replace(/\$\{[^}]+\}/, 'app.t27.ai')
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
  return `# Generated from specs/endpoints.t27 — do not edit by hand.
# Caddy reverse proxy for the Mini App and render API.
# Replace \`${exampleHost}\` with your deployment host (from PUBLIC_BASE_URL).
# This file is regenerated from specs/endpoints.t27 on every change.

${exampleHost} {

    # Mini App — served from owner's VPS, Caddy fronts the player SPA
    reverse_proxy localhost:3000 {
        header_up Host {upstream_hostport}
        header_up X-Real-IP {remote}
        header_up X-Forwarded-For {remote}
        header_up X-Forwarded-Proto {scheme}
    }

    # Render API — derived from PUBLIC_BASE_URL/api
    reverse_proxy /api/* localhost:3001 {
        header_up Host {upstream_hostport}
        header_up X-Real-IP {remote}
        header_up X-Forwarded-For {remote}
        header_up X-Forwarded-Proto {scheme}
    }

    # Webhook endpoint — derived from PUBLIC_BASE_URL/webhook
    reverse_proxy /webhook/* localhost:3002 {
        header_up Host {upstream_hostport}
        header_up X-Real-IP {remote}
        header_up X-Forwarded-For {remote}
        header_up X-Forwarded-Proto {scheme}
    }

    file_server
}
`
}

function main() {
  const args = process.argv.slice(2)
  const checkOnly = args.includes('--check')
  const dirIndex = args.indexOf('--dir')
  const targetDir = dirIndex !== -1 ? args[dirIndex + 1] : process.cwd()

  const spec = readSpec()
  const errors = checkSpec(spec)

  if (errors.length > 0) {
    console.error(
      'generate-env-caddy: specs/endpoints.t27 is not self-consistent:'
    )
    for (const e of errors) {
      console.error(`  - ${e}`)
    }
    process.exitCode = 1
    return
  }

  if (checkOnly) {
    console.log(
      'generate-env-caddy: OK — specs/endpoints.t27 is self-consistent'
    )
    return
  }

  const publicBaseUrlPlaceholder = '${PUBLIC_BASE_URL}'

  const envContent = generateEnv(publicBaseUrlPlaceholder)
  const caddyfileContent = generateCaddyfile(publicBaseUrlPlaceholder)

  const envPath = path.join(targetDir, '.env')
  const caddyPath = path.join(targetDir, 'Caddyfile')

  writeFileSync(envPath, envContent)
  writeFileSync(caddyPath, caddyfileContent)

  console.log(`generate-env-caddy: wrote ${envPath}`)
  console.log(`generate-env-caddy: wrote ${caddyPath}`)
  console.log(
    'Set PUBLIC_BASE_URL in the environment before deploying (e.g. https://app.t27.ai)'
  )
}

main()
