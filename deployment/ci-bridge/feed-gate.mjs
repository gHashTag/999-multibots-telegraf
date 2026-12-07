/**
 * FEED GATE VERDICT — judged by the compiled spec, not by the UI.
 *
 * Spec: automation/feed-gate (gHashTag/t27), vendored in spec/ with its
 * compiled logic. The Feed screen's business rules: card visibility,
 * video origin, load state (empty ≠ network error), sort mode, retry
 * and tab visibility. Exported so the player or an admin surface can
 * call the compiled logic without importing the WASM door directly.
 *
 *   import { feedState, cardVisible, videoLoadable } from './feed-gate.mjs'
 *
 * The spec is the source: feed-gate.t27 → t27c gen → zig → wasm32 →
 * spec/feed-gate.logic.ts → this file. No rule is written here.
 */
import * as LOGIC from './spec/feed-gate.logic.ts'
import * as SPEC from './spec/feed-gate.gen.ts'

export const FEED_LOADED = SPEC.FEED_LOADED
export const FEED_EMPTY = SPEC.FEED_EMPTY
export const FEED_ERROR_HTTP = SPEC.FEED_ERROR_HTTP
export const FEED_ERROR_NETWORK = SPEC.FEED_ERROR_NETWORK

export const cardVisible = LOGIC.cardVisible
export const videoLoadable = LOGIC.videoLoadable
export const feedState = LOGIC.feedState
export const sortMode = LOGIC.sortMode
export const tabVisible = LOGIC.tabVisible
export const retryNeeded = LOGIC.retryNeeded
