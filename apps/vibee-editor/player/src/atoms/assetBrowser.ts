import { atom } from 'jotai'
import { assetsAtom } from './assets'
import { BRAND_COLORS, STATUS_COLORS, type Asset } from '@vibee/atoms'

// ===============================
// Asset Browser State Atoms
// ===============================

// 'bot' — история генераций из Telegram-бота. Отдельная категория, а не
// смешение с остальными: остальные это ассеты ТЕКУЩЕГО проекта, лежащие на
// таймлайне, а эта — всё, что человек когда-либо сгенерировал в боте. Их
// объединение сделало бы обе бессмысленными.
export type AssetCategory =
  | 'all'
  | 'video'
  | 'audio'
  | 'image'
  | 'avatar'
  | 'bot'

// Current filter category
export const browserCategoryAtom = atom<AssetCategory>('all')

// Search query
export const browserSearchAtom = atom<string>('')

// Upload state
export const browserUploadingAtom = atom<boolean>(false)
export const browserUploadProgressAtom = atom<number>(0)

// Derived: filtered assets based on category and search
export const filteredAssetsAtom = atom<Asset[]>(get => {
  const assets = get(assetsAtom)
  const category = get(browserCategoryAtom)
  const search = get(browserSearchAtom).toLowerCase().trim()

  return assets.filter(asset => {
    // Category filter
    const matchesCategory = category === 'all' || asset.type === category

    // Search filter
    const matchesSearch =
      !search ||
      asset.name.toLowerCase().includes(search) ||
      asset.type.toLowerCase().includes(search)

    return matchesCategory && matchesSearch
  })
})

// Action: set category
export const setBrowserCategoryAtom = atom(
  null,
  (get, set, category: AssetCategory) => {
    set(browserCategoryAtom, category)
  }
)

// Action: set search
export const setBrowserSearchAtom = atom(null, (get, set, search: string) => {
  set(browserSearchAtom, search)
})

// Action: clear filters
export const clearBrowserFiltersAtom = atom(null, (get, set) => {
  set(browserCategoryAtom, 'all')
  set(browserSearchAtom, '')
})

// Category configuration for UI
export const CATEGORY_CONFIG: Record<
  AssetCategory,
  { label: string; labelRu: string; icon: string; color: string }
> = {
  all: { label: 'All', labelRu: 'Все', icon: '📁', color: '#888' },
  video: {
    label: 'Video',
    labelRu: 'Видео',
    icon: '🎬',
    color: BRAND_COLORS.amber,
  },
  audio: {
    label: 'Audio',
    labelRu: 'Аудио',
    icon: '🎵',
    color: STATUS_COLORS.success,
  },
  image: {
    label: 'Image',
    labelRu: 'Фото',
    icon: '🖼️',
    color: BRAND_COLORS.amber,
  },
  avatar: { label: 'Avatar', labelRu: 'Аватар', icon: '👤', color: '#ec4899' },
  bot: { label: 'From bot', labelRu: 'Из бота', icon: '🤖', color: '#3b82f6' },
}

// Get category counts
export const categoryCounts = atom(get => {
  const assets = get(assetsAtom)
  const counts: Record<AssetCategory, number> = {
    all: assets.length,
    video: 0,
    audio: 0,
    image: 0,
    avatar: 0,
    // Считается не из assetsAtom: история бота живёт в botAssetsAtom и
    // приезжает с сервера. Иначе Record<AssetCategory, number> не полон и
    // TypeScript ругается на отсутствующий ключ.
    bot: 0,
  }

  assets.forEach(asset => {
    if (asset.type in counts) {
      counts[asset.type as AssetCategory]++
    }
  })

  return counts
})
