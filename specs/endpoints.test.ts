import { describe, expect, it } from 'vitest'
import * as ENDPOINTS from './endpoints.gen'

// The contract of record lives in specs/endpoints.t27; this test verifies
// the generated module matches what the spec declares.
//
// SINGLE_SOURCE, STORAGE_RULES, CI_RULES are heredoc `str` consts that
// t27c gen-ts does not emit (they are documented in __NOT_EMITTED__).
// Their tests live in the spec's test blocks which the compiler checks.

describe('specs/endpoints.gen — binding test against specs/endpoints.t27', () => {
  it('declares KIND, ID, REPO, VERSION', () => {
    expect(ENDPOINTS.KIND).toBe('endpoints')
    expect(ENDPOINTS.ID).toBe('endpoints')
    expect(ENDPOINTS.REPO).toBe('999-multibots-telegraf')
    expect(ENDPOINTS.VERSION).toBe(2)
  })

  it('ALLOWED_DOMAINS includes production domains and telegram links', () => {
    expect(ENDPOINTS.ALLOWED_DOMAINS.length).toBeGreaterThanOrEqual(8)
    expect(ENDPOINTS.ALLOWED_DOMAINS).toContain('app.t27.ai')
    expect(ENDPOINTS.ALLOWED_DOMAINS).toContain('app.t27.ai/*')
    expect(ENDPOINTS.ALLOWED_DOMAINS).toContain('t.me')
    expect(ENDPOINTS.ALLOWED_DOMAINS).toContain('t.me/*')
    expect(ENDPOINTS.ALLOWED_DOMAINS).toContain('api.kie.ai')
  })

  it('FORBIDDEN_DOMAINS includes Railway patterns and fly.dev', () => {
    expect(ENDPOINTS.FORBIDDEN_DOMAINS.length).toBeGreaterThanOrEqual(4)
    expect(ENDPOINTS.FORBIDDEN_DOMAINS).toContain('*.railway.app')
    expect(ENDPOINTS.FORBIDDEN_DOMAINS).toContain('*.up.railway.app')
    expect(ENDPOINTS.FORBIDDEN_DOMAINS).toContain('*.railway.internal')
    expect(ENDPOINTS.FORBIDDEN_DOMAINS).toContain('*.fly.dev')
  })

  it('MIGRATION_PENDING_HOSTS contains legacy Railway hosts', () => {
    expect(ENDPOINTS.MIGRATION_PENDING_HOSTS.length).toBeGreaterThanOrEqual(16)
    expect(ENDPOINTS.MIGRATION_PENDING_HOSTS).toContain(
      'vibee-render-production.up.railway.app'
    )
    expect(ENDPOINTS.MIGRATION_PENDING_HOSTS).toContain(
      'vibee-editor-production.up.railway.app'
    )
    expect(ENDPOINTS.MIGRATION_PENDING_HOSTS).toContain(
      'bucket-production-8259.up.railway.app'
    )
    expect(ENDPOINTS.MIGRATION_PENDING_HOSTS).toContain(
      'trios-agent-server-production.up.railway.app'
    )
  })

  it('SECRET_REGISTRY lists all permitted secret names', () => {
    expect(ENDPOINTS.SECRET_REGISTRY.length).toBeGreaterThanOrEqual(11)
    expect(ENDPOINTS.SECRET_REGISTRY).toContain('BOT_TOKEN_12')
    expect(ENDPOINTS.SECRET_REGISTRY).toContain('SUPABASE_URL')
    expect(ENDPOINTS.SECRET_REGISTRY).toContain('SUPABASE_SERVICE_KEY')
    expect(ENDPOINTS.SECRET_REGISTRY).toContain('INFISICAL_SECRET_KEY')
    expect(ENDPOINTS.SECRET_REGISTRY).toContain('INNGEST_SIGNING_KEY')
  })

  it('PUBLIC_URL_REGISTRY defines production endpoints', () => {
    expect(ENDPOINTS.PUBLIC_URL_REGISTRY.length).toBeGreaterThanOrEqual(5)
    expect(ENDPOINTS.PUBLIC_URL_REGISTRY).toContain('https://app.t27.ai/')
  })

  it('SERVICE_HOSTS lists VPS services with proto and port', () => {
    expect(ENDPOINTS.SERVICE_HOSTS.length).toBeGreaterThanOrEqual(5)
    expect(ENDPOINTS.SERVICE_HOSTS).toContain('TELEGRAM_API_ROOT')
    expect(ENDPOINTS.SERVICE_HOSTS).toContain('proto:http')
    expect(ENDPOINTS.SERVICE_HOSTS).toContain('port:8081')
    expect(ENDPOINTS.SERVICE_HOSTS).toContain('host:vps')
  })

  it('documents expected omissions in __NOT_EMITTED__', () => {
    const omitted = ENDPOINTS.__NOT_EMITTED__.map(x => x.what)
    expect(omitted).toContain('const SINGLE_SOURCE')
    expect(omitted).toContain('const STORAGE_RULES')
    expect(omitted).toContain('const CI_RULES')
  })
})
