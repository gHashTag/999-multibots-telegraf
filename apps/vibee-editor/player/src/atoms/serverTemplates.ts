import { atom } from 'jotai'
import { DEFAULT_TRACKS } from '@vibee/atoms'
import { RENDER_URL } from '../config'
import { apiFetch, explainApiError } from '../lib/apiFetch'
import { applySettings, selectedTemplateIdAtom } from './templates'
import { tracksAtom } from './tracks'

/**
 * Шаблоны, которые сервер РЕАЛЬНО умеет рендерить.
 *
 * Раньше витрина строилась из статического массива в localStorage, где обе
 * записи указывали на одну и ту же композицию SplitTalkingHead. Человек не мог
 * выбрать ни клубный нуар, ни гравюру блога — их просто не существовало в
 * интерфейсе, хотя на сервере они есть.
 *
 * Источник — GET /templates: сервер пересекает витрину с содержимым бандла и
 * отдаёт только то, что действительно рендерится. Рукописный список на
 * клиенте неизбежно расходится с сервером, и это уже стоило падений задач с
 * «Could not find composition».
 */

export interface ServerTemplateField {
  key: string
  label: string
  kind: 'text' | 'media' | 'captions' | 'number' | 'list'
  required?: boolean
  hint?: string
}

export interface ServerTemplate {
  id: string
  title: string
  tagline: string
  about: string
  poster?: string
  sample?: string
  accent: string
  fields: ServerTemplateField[]
  rules: string[]
  width: number
  height: number
  fps: number
  durationInFrames: number
}

export const serverTemplatesAtom = atom<ServerTemplate[]>([])
export const serverTemplatesLoadingAtom = atom<boolean>(false)
/** Пусто — значит ошибки не было. Пустой список шаблонов это другое состояние. */
export const serverTemplatesErrorAtom = atom<string>('')

export const loadServerTemplatesAtom = atom(null, async (get, set) => {
  if (get(serverTemplatesLoadingAtom)) return
  set(serverTemplatesLoadingAtom, true)
  set(serverTemplatesErrorAtom, '')
  try {
    const data = await apiFetch<{ templates?: ServerTemplate[] }>(
      `${RENDER_URL}/templates`
    )
    set(
      serverTemplatesAtom,
      Array.isArray(data?.templates) ? data.templates : []
    )
  } catch (e) {
    // Причина показывается человеку: молчаливый пустой список неотличим от
    // «шаблонов нет», и чинить такое вслепую невозможно.
    set(serverTemplatesErrorAtom, explainApiError(e))
    set(serverTemplatesAtom, [])
  } finally {
    set(serverTemplatesLoadingAtom, false)
  }
})

/**
 * A CANON CLICK IN THE EDITOR IS HONEST, NOT FOR SHOW.
 *
 * Before this, the click called selectTemplateAtom, which looked the template
 * up in the local templatesAtom, found nothing and exited SILENTLY: the canon
 * was not highlighted, never reached the timeline, never showed up in the
 * preview — it looked like a dead button.
 *
 * The editor builds exactly one composition — SplitTalkingHead
 * (src/compositions in the player, COMPOSITIONS with a single entry). Hence:
 *
 *   • the "Split" canon is loaded for real: default split-reel settings +
 *     default tracks — the preview and the timeline fill up;
 *   • the other canons (Noir, Engraving, Lila, Promo) are rendered by the
 *     server and cannot be assembled in the editor — the click marks the
 *     choice, and the panel says so in words (templates.canonServerOnly).
 *     Nothing to promise.
 */
export const applyServerTemplateAtom = atom(
  null,
  (_get, set, tpl: ServerTemplate) => {
    set(selectedTemplateIdAtom, tpl.id)

    if (tpl.id === 'SplitTalkingHead') {
      applySettings(set, {
        lipSyncVideo: '/lipsync/lipsync.mp4',
        coverImage: '/covers/poster.jpeg',
        backgroundMusic: '/audio/music/bgmusic.mp3',
        musicVolume: 0.06,
        showCaptions: true,
      })
      set(tracksAtom, JSON.parse(JSON.stringify(DEFAULT_TRACKS)))
    }
  }
)
