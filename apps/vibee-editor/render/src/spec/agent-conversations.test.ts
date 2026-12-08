// Binding test for specs/automation/agent-conversations.t27 (vendored beside
// this file with its `t27c gen-ts` output and its compiled fns). Every spec
// test title below is the spec's, word for word; every vector is the spec's.
// The host parity block keeps render/src/agent/conversation.ts on the spec's
// numbers instead of restating them.
import { describe, expect, it } from 'vitest'
import * as SPEC from './agent-conversations.gen'
import {
  baseSplits,
  conversationAccepted,
  idWellFormed,
} from './agent-conversations.logic'
import {
  CONVERSATION_RE,
  CONVERSATION_SEP,
  conversationThread,
  splittable,
} from '../agent/conversation'

describe('agent-conversations spec vectors', () => {
  it('an id splits only the own and specialist threads, never a client, room or queen thread', () => {
    expect(baseSplits(true, false, false, false)).toBe(true) // self
    expect(baseSplits(false, true, false, false)).toBe(true) // specialist
    expect(baseSplits(false, false, true, false)).toBe(false) // client
    expect(baseSplits(false, false, false, true)).toBe(false) // room
    expect(SPEC.SELF_SPLITS && SPEC.SPECIALIST_SPLITS).toBe(true)
    expect(!SPEC.CLIENT_SPLITS && !SPEC.ROOM_SPLITS && !SPEC.QUEEN_SPLITS).toBe(
      true
    )
  })

  it('a well formed id is four to twenty-four long; outside that it is refused, not rebased', () => {
    expect(idWellFormed(4)).toBe(true)
    expect(idWellFormed(24)).toBe(true)
    expect(idWellFormed(3)).toBe(false)
    expect(idWellFormed(25)).toBe(false)
    expect(SPEC.MALFORMED_IS_400).toBe(true)
  })

  it('no id leaves the gate as it was, so every existing caller keeps its thread', () => {
    expect(SPEC.NO_ID_LEAVES_GATE_UNTOUCHED).toBe(true)
    expect(conversationAccepted(true, true, 0, false)).toBe(true) // base ok, no id -> ok
    expect(conversationAccepted(false, true, 0, false)).toBe(false) // base refused, no id -> refused
    expect(SPEC.NO_ID_IS_BASE).toBe(true)
  })

  it('an id opens nothing its base thread did not, and only where the base splits', () => {
    expect(SPEC.BASE_GATE_FIRST).toBe(true)
    expect(conversationAccepted(true, true, 8, true)).toBe(true) // ok base, splits, good id
    expect(conversationAccepted(false, true, 8, true)).toBe(false) // base refused -> refused
    expect(conversationAccepted(true, false, 8, true)).toBe(false) // client/room base -> refused
    expect(conversationAccepted(true, true, 2, true)).toBe(false) // bad id -> refused
  })

  it('the routes, the list and the deletion carry the conversation through unchanged', () => {
    expect(SPEC.ROUTES_WITH_CONVERSATION).toBe(4)
    expect(SPEC.LIST_ROUTE).toBe('/api/agent/conversations')
    expect(SPEC.DELETE_FORGETS_TITLE).toBe(true)
    expect(SPEC.TITLE_FALLBACK).toBe('first-user-message')
    expect(SPEC.SEP).toBe('~')
  })

  it('the app runs one stream, queue, Stop and draft per conversation, not one for all', () => {
    expect(SPEC.STREAM_PER_CONVERSATION).toBe(true)
    expect(SPEC.QUEUE_PER_CONVERSATION).toBe(true)
    expect(SPEC.STOP_CUTS_ONE).toBe(true)
    expect(SPEC.DRAFT_PER_CONVERSATION).toBe(true)
  })

  it('only the rail being seen live is left unclaimed', () => {
    expect(SPEC.SEEN_LIVE).toBe(false)
    expect(SPEC.VERSION).toBe(1)
    expect(SPEC.ID).toBe('agent-conversations')
  })
})

describe('host parity with the spec', () => {
  it('the host regex and separator come from the generated numbers, not a retyped copy', () => {
    expect(CONVERSATION_RE.source).toBe(
      `^[a-z0-9]{${SPEC.ID_MIN_LEN},${SPEC.ID_MAX_LEN}}$`
    )
    expect(CONVERSATION_SEP).toBe(SPEC.SEP)
  })

  it('splittable answers base_splits for the host thread shapes', () => {
    expect(splittable('self')).toBe(baseSplits(true, false, false, false))
    expect(splittable('agent:rtl')).toBe(baseSplits(false, true, false, false))
    expect(splittable('client:123')).toBe(baseSplits(false, false, true, false))
    expect(splittable('room:9')).toBe(baseSplits(false, false, false, true))
  })

  it('an already-split thread never splits again, and the thread key carries the id', () => {
    expect(splittable('self~k3x9')).toBe(false)
    expect(conversationThread('self', 'k3x9')).toBe(`self${SPEC.SEP}k3x9`)
    expect('abcd').toMatch(CONVERSATION_RE)
    expect('abc').not.toMatch(CONVERSATION_RE)
    expect('a'.repeat(SPEC.ID_MAX_LEN + 1)).not.toMatch(CONVERSATION_RE)
  })
})
