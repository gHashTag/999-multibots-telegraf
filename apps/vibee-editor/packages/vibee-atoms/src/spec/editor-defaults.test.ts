import { describe, expect, it } from 'vitest'
import * as spec from './editor-defaults.gen'
import {
  BACKGROUND_ASSET_IDS,
  BACKGROUND_ASSET_URLS,
  DEFAULT_ASSETS,
  DEFAULT_ASSET_IDS,
} from '../defaults'
import { EDITOR_KEY_UPGRADES } from '../editorStorage'
import { STORAGE_KEYS } from '../keys'

const urls = DEFAULT_ASSETS.map(asset => asset.url)

describe('editor-defaults.t27 against the host', () => {
  it('every default path is a public path with no /public prefix', () => {
    expect(urls).toContain(spec.LIPSYNC_URL)
    expect(urls).toContain(spec.COVER_URL)
    expect(urls).toContain(spec.MUSIC_URL)
    for (const url of urls) {
      expect(url.startsWith('/')).toBe(true)
      expect(url.startsWith('/public/')).toBe(false)
    }
    // The dead names are upgrade inputs only, never current defaults.
    expect(urls).not.toContain('/music/business.mp3')
    expect(urls).not.toContain('/covers/cover.jpeg')
  })

  it('the five background reels are named by number, not by name', () => {
    const backgrounds = DEFAULT_ASSETS.filter(asset => asset.type === 'video')
    expect(backgrounds.map(asset => asset.url)).toEqual([
      spec.LIPSYNC_URL,
      spec.BACKGROUND_1_URL,
      spec.BACKGROUND_2_URL,
      spec.BACKGROUND_3_URL,
      spec.BACKGROUND_4_URL,
      spec.BACKGROUND_5_URL,
    ])
    expect(
      backgrounds
        .filter(asset => asset.url !== spec.LIPSYNC_URL)
        .map(a => a.name)
    ).toEqual(['Фон 1', 'Фон 2', 'Фон 3', 'Фон 4', 'Фон 5'])
    expect(BACKGROUND_ASSET_URLS).toEqual([
      spec.BACKGROUND_1_URL,
      spec.BACKGROUND_2_URL,
      spec.BACKGROUND_3_URL,
      spec.BACKGROUND_4_URL,
      spec.BACKGROUND_5_URL,
    ])
    expect(BACKGROUND_ASSET_IDS).toEqual([
      spec.ASSET_BACKGROUND_1_ID,
      spec.ASSET_BACKGROUND_2_ID,
      spec.ASSET_BACKGROUND_3_ID,
      spec.ASSET_BACKGROUND_4_ID,
      spec.ASSET_BACKGROUND_5_ID,
    ])
  })

  it("the first template's assets keep stable ids", () => {
    expect(DEFAULT_ASSET_IDS).toEqual([
      spec.ASSET_LIPSYNC_ID,
      spec.ASSET_COVER_ID,
      spec.ASSET_MUSIC_ID,
      spec.ASSET_BACKGROUND_1_ID,
      spec.ASSET_BACKGROUND_2_ID,
      spec.ASSET_BACKGROUND_3_ID,
      spec.ASSET_BACKGROUND_4_ID,
      spec.ASSET_BACKGROUND_5_ID,
    ])
    expect(new Set(DEFAULT_ASSET_IDS).size).toBe(DEFAULT_ASSET_IDS.length)
    for (const asset of DEFAULT_ASSETS) {
      expect(DEFAULT_ASSET_IDS).toContain(asset.id)
    }
  })

  it('the persisted keys are the ones the migration moves to', () => {
    expect(STORAGE_KEYS.tracks).toBe(spec.STORAGE_KEY_TRACKS)
    expect(STORAGE_KEYS.assets).toBe(spec.STORAGE_KEY_ASSETS)
    expect(STORAGE_KEYS.templates).toBe(spec.STORAGE_KEY_TEMPLATES)
    expect(STORAGE_KEYS.selectedTemplate).toBe(
      spec.STORAGE_KEY_SELECTED_TEMPLATE
    )
    expect(STORAGE_KEYS.templateSettings).toBe(
      spec.STORAGE_KEY_TEMPLATE_SETTINGS
    )

    expect(EDITOR_KEY_UPGRADES.map(u => u.from)).toEqual([
      'vibee-tracks-v17',
      'vibee-assets-v14',
      'vibee-templates',
      'vibee-selected-template',
      'vibee-template-settings-v1',
    ])
    expect(EDITOR_KEY_UPGRADES.map(u => u.to)).toEqual([
      spec.STORAGE_KEY_TRACKS,
      spec.STORAGE_KEY_ASSETS,
      spec.STORAGE_KEY_TEMPLATES,
      spec.STORAGE_KEY_SELECTED_TEMPLATE,
      spec.STORAGE_KEY_TEMPLATE_SETTINGS,
    ])
  })
})
