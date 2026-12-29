// ============================================================================
// Generate Panel — per-stage field config (single source for audio/image/video)
// ============================================================================
//
// Each stage's fields are defined here as the "stage -> fields" table.
// Extra fields of a stage are removed via config (by dropping them from the
// stage's array), not by editing JSX.
// Field block structure: label -> input -> optional chips -> hint/error.
// All components are UI Kit (lucide-react) and plain HTML elements with
// classes from GeneratePanel.css. No local styles are added.
//
// GenerateTab: 'image' | 'video' | 'audio' | 'lipsync'

import type { GenerateTab } from '@/atoms/generateResults'

export type GenerateFieldType =
  | 'model' // model choice (buttons)
  | 'text' // text field (textarea)
  | 'voice' // voice grid
  | 'speed' // speed slider (range)
  | 'aspect' // aspect-ratio chips
  | 'duration' // duration chips
  | 'audioSource' // audio upload
  | 'imageSource' // image upload
  | 'myPhotos' // avatar photo grid
  | 'broll' // B-Roll frame queue

export interface GenerateFieldConfig {
  id: string
  type: GenerateFieldType
  labelKey: string // translation key t('...')
}

/**
 * Single stage -> fields table.
 * Array order is the sidebar render order.
 * Remove a field from a stage — drop its entry from the stage's array.
 */
export const STAGE_FIELD_CONFIG: Record<GenerateTab, GenerateFieldConfig[]> = {
  image: [
    { id: 'model', type: 'model', labelKey: 'generate.model' },
    { id: 'prompt', type: 'text', labelKey: 'generate.prompt' },
    { id: 'aspect', type: 'aspect', labelKey: 'generate.aspectRatio' },
  ],
  video: [
    { id: 'model', type: 'model', labelKey: 'generate.model' },
    { id: 'prompt', type: 'text', labelKey: 'generate.prompt' },
    { id: 'duration', type: 'duration', labelKey: 'generate.duration' },
    { id: 'aspect', type: 'aspect', labelKey: 'generate.aspectRatio' },
  ],
  audio: [
    { id: 'model', type: 'model', labelKey: 'generate.model' },
    { id: 'voice', type: 'voice', labelKey: 'generate.voice' },
    { id: 'text', type: 'text', labelKey: 'generate.text' },
    { id: 'speed', type: 'speed', labelKey: 'generate.speed' },
  ],
  lipsync: [
    {
      id: 'audioSource',
      type: 'audioSource',
      labelKey: 'generate.audioSource',
    },
    {
      id: 'imageSource',
      type: 'imageSource',
      labelKey: 'generate.imageSource',
    },
    { id: 'myPhotos', type: 'myPhotos', labelKey: 'generate.myPhotos' },
    { id: 'model', type: 'model', labelKey: 'generate.model' },
  ],
}

/**
 * Reference sidebar of the /generate/script page (Script.tsx, its own
 * component — not a GeneratePanel tab, so it is not part of GenerateTab and
 * is not rendered by renderField). The field list comes from Script.tsx and
 * serves as the structure reference that audio/image/video/lipsync sidebars
 * should match (apart from the set of stage fields).
 */
export interface ScriptSidebarField {
  id: string
  type: 'text' | 'select' | 'chips'
  label: string
}

export const SCRIPT_SIDEBAR_ETALON: ScriptSidebarField[] = [
  { id: 'topic', type: 'text', label: 'Тема видео / Video Topic' },
  { id: 'niche', type: 'select', label: 'Ниша / Niche' },
  { id: 'style', type: 'chips', label: 'Стиль / Style' },
  { id: 'duration', type: 'chips', label: 'Длительность / Duration' },
  { id: 'language', type: 'chips', label: 'Язык / Script Language' },
]
