import { atom } from 'jotai'
import { DEFAULT_TRACKS } from '@vibee/atoms'
import { RENDER_URL } from '../config'
import { apiFetch, explainApiError } from '../lib/apiFetch'
import { applySettings, selectedTemplateIdAtom } from './templates'
import { SPLIT_COMPOSITION } from '../spec/template-select.gen'
import { isSplit, selectionMode } from '../spec/template-select.logic'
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
 * The editor builds exactly one composition — the split composition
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

    if (selectionMode(true, isSplit(tpl.id, SPLIT_COMPOSITION)) === 'split') {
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

export interface ServerPreview {
  id: string
  title: string
  src: string
  width: number
  height: number
  fps: number
  durationInFrames: number
}

/**
 * When the selection is a SERVER canon the editor cannot compose (anything but
 * SplitTalkingHead), the canvas and the timeline must show that canon honestly:
 * the canvas plays its rendered sample, the timeline shows one read-only block.
 * Split and local templates compose in the editor, so they return null and the
 * normal Split path runs. Without this, clicking a canon changed nothing but
 * the card highlight (tracks 1963 -> 1963, canvas still "Сборка из ИИ").
 */
export const serverPreviewAtom = atom<ServerPreview | null>(get => {
  const id = get(selectedTemplateIdAtom)
  if (!id) return null
  const tpl = get(serverTemplatesAtom).find(t => t.id === id)
  if (!tpl || isSplit(tpl.id, SPLIT_COMPOSITION)) return null
  if (!tpl.sample) return null
  const src = tpl.sample.startsWith('/')
    ? `${RENDER_URL}${tpl.sample}`
    : tpl.sample
  return {
    id: tpl.id,
    title: tpl.title,
    src,
    width: tpl.width,
    height: tpl.height,
    fps: tpl.fps,
    durationInFrames: tpl.durationInFrames,
  }
})
