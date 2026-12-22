/**
 * Spec endpoints.t27 (src/spec/endpoints.t27): the Railway service hosts of
 * 999-multibots-telegraf replaced by environment variables on VPS.
 * Binds every generated const to its expected value from the spec.
 */
import { describe, expect, it } from 'vitest'
import * as SPEC from './endpoints.gen'

describe('spec endpoints.t27 — every host has exactly one env name', () => {
  it('VIBEE_RENDER_ENV', () => {
    expect(SPEC.VIBEE_RENDER_ENV).toBe('VIBEE_RENDER_URL')
  })
  it('VIBEE_EDITOR_ENV', () => {
    expect(SPEC.VIBEE_EDITOR_ENV).toBe('VIBEE_EDITOR_URL')
  })
  it('BUCKET_ENV', () => {
    expect(SPEC.BUCKET_ENV).toBe('BUCKET_URL')
  })
  it('SUPABASE_GATEWAY_ENV', () => {
    expect(SPEC.SUPABASE_GATEWAY_ENV).toBe('SUPABASE_GATEWAY_URL')
  })
  it('MULTIBOTS_TELEGRAPH_ENV', () => {
    expect(SPEC.MULTIBOTS_TELEGRAPH_ENV).toBe('MULTIBOTS_TELEGRAPH_URL')
  })
  it('TRIOS_AGENT_ENV', () => {
    expect(SPEC.TRIOS_AGENT_ENV).toBe('TRIOS_AGENT_URL')
  })
  it('INNGEST_ENV', () => {
    expect(SPEC.INNGEST_ENV).toBe('INNGEST_URL')
  })
})

describe('spec endpoints.t27 — every env name maps to its Railway host', () => {
  it('VIBEE_RENDER_HOST', () => {
    expect(SPEC.VIBEE_RENDER_HOST).toBe(
      'vibee-render-production.up.railway.app'
    )
  })
  it('VIBEE_EDITOR_HOST', () => {
    expect(SPEC.VIBEE_EDITOR_HOST).toBe(
      'vibee-editor-production.up.railway.app'
    )
  })
  it('BUCKET_HOST', () => {
    expect(SPEC.BUCKET_HOST).toBe('bucket-production-8259.up.railway.app')
  })
  it('SUPABASE_GATEWAY_HOST', () => {
    expect(SPEC.SUPABASE_GATEWAY_HOST).toBe(
      'supabase-gateway-production-122d.up.railway.app'
    )
  })
  it('MULTIBOTS_TELEGRAPH_HOST', () => {
    expect(SPEC.MULTIBOTS_TELEGRAPH_HOST).toBe(
      '999-multibots-telegraf-production.up.railway.app'
    )
  })
  it('TRIOS_AGENT_HOST', () => {
    expect(SPEC.TRIOS_AGENT_HOST).toBe(
      'trios-agent-server-production.up.railway.app'
    )
  })
  it('INNGEST_HOST', () => {
    expect(SPEC.INNGEST_HOST).toBe(
      'inngestinngest-production-c468.up.railway.app'
    )
  })
})

describe('spec endpoints.t27 — no two hosts share one env name', () => {
  const envNames = [
    SPEC.VIBEE_RENDER_ENV,
    SPEC.VIBEE_EDITOR_ENV,
    SPEC.BUCKET_ENV,
    SPEC.SUPABASE_GATEWAY_ENV,
    SPEC.MULTIBOTS_TELEGRAPH_ENV,
    SPEC.TRIOS_AGENT_ENV,
    SPEC.INNGEST_ENV,
  ] as const

  it('all env names are distinct', () => {
    for (let i = 0; i < envNames.length; i++) {
      for (let j = i + 1; j < envNames.length; j++) {
        expect(envNames[i]).not.toBe(envNames[j])
      }
    }
  })

  it('KIND, ID, REPO, VERSION match the spec header', () => {
    expect(SPEC.KIND).toBe('endpoints')
    expect(SPEC.ID).toBe('endpoints')
    expect(SPEC.REPO).toBe('999-multibots-telegraf')
    expect(SPEC.VERSION).toBe(1)
  })

  it('declaration order is preserved', () => {
    expect(SPEC.__DECL_ORDER__).toEqual([
      'KIND',
      'ID',
      'REPO',
      'VERSION',
      'VIBEE_RENDER_ENV',
      'VIBEE_EDITOR_ENV',
      'BUCKET_ENV',
      'SUPABASE_GATEWAY_ENV',
      'MULTIBOTS_TELEGRAPH_ENV',
      'TRIOS_AGENT_ENV',
      'INNGEST_ENV',
      'VIBEE_RENDER_HOST',
      'VIBEE_EDITOR_HOST',
      'BUCKET_HOST',
      'SUPABASE_GATEWAY_HOST',
      'MULTIBOTS_TELEGRAPH_HOST',
      'TRIOS_AGENT_HOST',
      'INNGEST_HOST',
    ])
  })

  it('nothing was dropped by t27c gen-ts', () => {
    expect(SPEC.__NOT_EMITTED__).toEqual([])
  })

  it('excluded hosts are not in this spec', () => {
    assert(
      SPEC.VIBEE_RENDER_HOST !==
        'ai-server-production-production-8e2d.up.railway.app'
    )
    assert(SPEC.VIBEE_RENDER_HOST !== 'board-production-2dec.up.railway.app')
    assert(SPEC.VIBEE_RENDER_HOST !== 'queen-ollama-production.up.railway.app')
    assert(SPEC.VIBEE_RENDER_HOST !== 't27b-lab-production.up.railway.app')
    assert(SPEC.VIBEE_RENDER_HOST !== 'example.railway.app')
  })
})

function assert(condition: unknown): asserts condition {
  if (!condition) {
    throw new Error('Assertion failed')
  }
}
