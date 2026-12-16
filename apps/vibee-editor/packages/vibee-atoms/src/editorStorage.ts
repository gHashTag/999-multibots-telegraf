// Editor storage upgrades: old persisted state is repaired on load.
//
// The keys bumped here mean "the shape of the value changed". The upgrade
// keeps the old value and copies it to the new key, with the dead asset paths
// fixed, instead of telling a person to clear localStorage and lose a project.

import * as EDITOR_DEFAULTS from './spec/editor-defaults.gen'

export const REAL_MUSIC_URL = EDITOR_DEFAULTS.MUSIC_URL
export const REAL_COVER_URL = EDITOR_DEFAULTS.COVER_URL

interface EditorStorageLike {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
  removeItem: (key: string) => void
}

interface AssetLike {
  url?: string
  [key: string]: unknown
}

interface TemplateLike {
  defaultProps?: Record<string, unknown>
  [key: string]: unknown
}

export interface EditorKeyUpgrade {
  from: string
  to: string
  transform?: (value: unknown) => unknown
}

/** A path that does not exist as a public file, mapped to the one that does. */
export function normalizePublicAssetUrl(url: unknown): string | undefined {
  if (typeof url !== 'string' || url.length === 0) return undefined
  if (url.startsWith('/music/')) return REAL_MUSIC_URL
  if (url === '/covers/cover.jpeg') return REAL_COVER_URL
  return url
}

function parseJson(value: string | null): unknown {
  if (!value) return undefined
  try {
    return JSON.parse(value)
  } catch {
    return undefined
  }
}

export function normalizeAssets(value: unknown): unknown {
  if (!Array.isArray(value)) return value
  return value.map((asset: AssetLike) => {
    if (!asset || typeof asset !== 'object') return asset
    const url = normalizePublicAssetUrl(asset.url)
    return url === undefined || url === asset.url ? asset : { ...asset, url }
  })
}

function normalizeMediaProps(props: Record<string, unknown>): void {
  const cover = normalizePublicAssetUrl(props.coverImage)
  if (cover) props.coverImage = cover
  const music = normalizePublicAssetUrl(props.backgroundMusic)
  if (music) props.backgroundMusic = music
  if (Array.isArray(props.backgroundVideos)) {
    props.backgroundVideos = props.backgroundVideos.map(
      url => normalizePublicAssetUrl(url) ?? url
    )
  }
}

export function normalizeTemplates(value: unknown): unknown {
  if (!Array.isArray(value)) return value
  const templates = value.map((template: TemplateLike) => {
    if (!template || typeof template !== 'object' || !template.defaultProps)
      return template
    const defaultProps = { ...template.defaultProps }
    normalizeMediaProps(defaultProps)
    return { ...template, defaultProps }
  })
  // An empty template list is the old broken state, not a project: drop it and
  // let the editor's default templates load.
  return templates.length === 0 ? undefined : templates
}

export function normalizeTemplateSettings(value: unknown): unknown {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value
  const settings: Record<string, unknown> = {}
  for (const [key, raw] of Object.entries(value)) {
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      const copy = { ...(raw as Record<string, unknown>) }
      normalizeMediaProps(copy)
      settings[key] = copy
      continue
    }
    settings[key] = raw
  }
  return settings
}

// The editor key upgrades, in the order they must run.
export const EDITOR_KEY_UPGRADES: EditorKeyUpgrade[] = [
  {
    from: 'vibee-tracks-v17',
    to: EDITOR_DEFAULTS.STORAGE_KEY_TRACKS,
  },
  {
    from: 'vibee-assets-v14',
    to: EDITOR_DEFAULTS.STORAGE_KEY_ASSETS,
    transform: normalizeAssets,
  },
  {
    from: 'vibee-templates',
    to: EDITOR_DEFAULTS.STORAGE_KEY_TEMPLATES,
    transform: normalizeTemplates,
  },
  {
    from: 'vibee-selected-template',
    to: EDITOR_DEFAULTS.STORAGE_KEY_SELECTED_TEMPLATE,
  },
  {
    from: 'vibee-template-settings-v1',
    to: EDITOR_DEFAULTS.STORAGE_KEY_TEMPLATE_SETTINGS,
    transform: normalizeTemplateSettings,
  },
]

/**
 * Run every editor key upgrade once. A dead value is dropped, not copied:
 * the editor must open with a usable default instead of a broken project.
 * A valid value is copied and repaired, and only then is the old key removed.
 */
export function runEditorStorageUpgrades(storage: EditorStorageLike): string[] {
  if (!storage || typeof storage.getItem !== 'function') return []
  const migrated: string[] = []

  for (const upgrade of EDITOR_KEY_UPGRADES) {
    const next = storage.getItem(upgrade.to)
    if (next !== null) continue
    const old = storage.getItem(upgrade.from)
    if (old === null) continue

    const parsed = parseJson(old)
    if (parsed === undefined) {
      // Invalid JSON: leave the new key absent so the default loads.
      storage.removeItem(upgrade.from)
      migrated.push(`${upgrade.from} -> dropped invalid`)
      continue
    }

    const value = upgrade.transform ? upgrade.transform(parsed) : parsed
    if (value === undefined) {
      storage.removeItem(upgrade.from)
      migrated.push(`${upgrade.from} -> dropped invalid`)
      continue
    }

    storage.setItem(upgrade.to, JSON.stringify(value))
    storage.removeItem(upgrade.from)
    migrated.push(`${upgrade.from} -> ${upgrade.to}`)
  }

  return migrated
}

/** Browser convenience wrapper; no-op outside a browser. */
export function runBrowserEditorStorageUpgrades(): string[] {
  if (typeof window === 'undefined' || !window.localStorage) return []
  return runEditorStorageUpgrades(window.localStorage)
}
