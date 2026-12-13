// ===============================
// Voices Atom - the voices of Kie's TTS (list in @vibee/atoms)
// ===============================

import { atom } from 'jotai'
import { atomWithStorage } from 'jotai/utils'
import { KIE_TTS_VOICES, STORAGE_KEYS } from '@vibee/atoms'
import { API_BASE } from '../config'

export interface Voice {
  id: string
  name: string
  category: string
  labels?: Record<string, string>
  preview_url?: string
}

/**
 * The list shown before the first `/api/voices` answer and when the network
 * drops: the SAME list the server answers with (@vibee/atoms kie-voices.ts),
 * not a copy. Hand-copied fallbacks drifted twice -- first `sarah`, `rachel`,
 * `josh` (ids no provider knew), then MiniMax ids the Kie leg could not speak.
 */
const FALLBACK_VOICES: Voice[] = KIE_TTS_VOICES.map(v => ({
  ...v,
  labels: { ...v.labels },
}))

// Voices cached in localStorage (refreshed on fetch)
export const voicesAtom = atomWithStorage<Voice[]>(
  STORAGE_KEYS.voices,
  FALLBACK_VOICES
)

// Loading state
export const voicesLoadingAtom = atom(false)

// Error state
export const voicesErrorAtom = atom<string | null>(null)

// Selected voice ID (persisted)
export const selectedVoiceAtom = atomWithStorage<string>(
  STORAGE_KEYS.selectedVoice,
  ''
)

/**
 * ЧЬИ это голоса. Сервер называет провайдера в ответе, а веб выбрасывал поле
 * and labelled every voice with another provider's name - including the Kie
 * voices it now shows. The label comes from the server's answer, it is not
 * hardcoded: the name that used to sit here belongs to a provider we cannot
 * reach (no key), and the promise in the list led to a refusal.
 */
export const voiceProviderAtom = atom<string>('')

// Fetch voices action atom
export const fetchVoicesAtom = atom(null, async (get, set) => {
  // Don't fetch if already loading
  if (get(voicesLoadingAtom)) return

  set(voicesLoadingAtom, true)
  set(voicesErrorAtom, null)

  try {
    const response = await fetch(`${API_BASE}/api/voices`)
    const data = await response.json()

    if (data.success && data.voices && data.voices.length > 0) {
      set(voicesAtom, data.voices)
      if (data.provider) set(voiceProviderAtom, data.provider)

      /*
       * ВЫБОР СВЕРЯЕТСЯ СО СПИСКОМ, А НЕ ТОЛЬКО С ПУСТОТОЙ.
       *
       * Здесь стояло «поставить первый, если не выбрано ничего» — и этого
       * мало ровно тогда, когда список СМЕНИЛСЯ. У всех, кто заходил
       * before, the storage holds `sarah` or the id of a voice from a provider
       * we no longer have; the list arrives new, the choice stays
       * old, and the provider refuses again
       * получает строку, которой не знает. То есть починка выбора голоса
       * не подействовала бы ни на одного вернувшегося.
       *
       * Приложение так и делает с самого начала (GenerateScreen.swift):
       * нет выбранного в новом списке — берём первый.
       */
      const currentSelected = get(selectedVoiceAtom)
      const естьВСписке = data.voices.some(
        (v: Voice) => v.id === currentSelected
      )
      if (!currentSelected || !естьВСписке) {
        set(selectedVoiceAtom, data.voices[0].id)
      }

      console.log(
        `[Voices] Loaded ${data.voices.length} voices (${data.provider || 'unknown provider'})`
      )
    } else {
      console.warn('[Voices] No voices returned, using fallback')
      set(voicesErrorAtom, data.error || 'No voices available')
    }
  } catch (err) {
    console.error('[Voices] Failed to load voices:', err)
    set(voicesErrorAtom, 'Failed to load voices')
  } finally {
    set(voicesLoadingAtom, false)
  }
})
