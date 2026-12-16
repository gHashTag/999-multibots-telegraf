import { describe, expect, it } from 'vitest'
import {
  EDITOR_KEY_UPGRADES,
  normalizeAssets,
  normalizeTemplates,
  normalizeTemplateSettings,
  runEditorStorageUpgrades,
} from '../editorStorage'

class MemoryStorage {
  map = new Map<string, string>()
  getItem(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) as string) : null
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value)
  }
  removeItem(key: string): void {
    this.map.delete(key)
  }
}

describe('editor storage upgrades', () => {
  it('repairs dead asset paths while preserving the asset objects', () => {
    const fixed = normalizeAssets([
      { id: 'asset-music-business', type: 'audio', url: '/music/business.mp3' },
      { id: 'asset-cover', type: 'image', url: '/covers/cover.jpeg' },
      { id: 'asset-lipsync', type: 'video', url: '/lipsync/lipsync.mp4' },
    ])
    expect(fixed).toEqual([
      {
        id: 'asset-music-business',
        type: 'audio',
        url: '/audio/music/bgmusic.mp3',
      },
      {
        id: 'asset-cover',
        type: 'image',
        url: '/covers/poster.jpeg',
      },
      { id: 'asset-lipsync', type: 'video', url: '/lipsync/lipsync.mp4' },
    ])
  })

  it('repairs template media props and drops an empty template list', () => {
    expect(
      normalizeTemplates([
        { id: 't', defaultProps: { backgroundMusic: '/music/corporate.mp3' } },
      ])
    ).toEqual([
      {
        id: 't',
        defaultProps: { backgroundMusic: '/audio/music/bgmusic.mp3' },
      },
    ])
    expect(normalizeTemplates([])).toBeUndefined()
  })

  it('repairs per-template settings without touching non-media values', () => {
    expect(
      normalizeTemplateSettings({
        'vibee-reel-1': {
          musicVolume: 0.06,
          backgroundMusic: '/music/upbeat.mp3',
        },
      })
    ).toEqual({
      'vibee-reel-1': {
        musicVolume: 0.06,
        backgroundMusic: '/audio/music/bgmusic.mp3',
      },
    })
  })

  it('copies old keys to bumped keys and removes the old key only after', () => {
    const storage = new MemoryStorage()
    storage.setItem(
      'vibee-assets-v14',
      JSON.stringify([{ id: 'a', url: '/music/business.mp3' }])
    )
    storage.setItem(
      'vibee-templates',
      JSON.stringify([
        {
          id: 'vibee-reel-1',
          defaultProps: { coverImage: '/covers/cover.jpeg' },
        },
      ])
    )
    storage.setItem('vibee-selected-template', JSON.stringify('vibee-reel-1'))
    storage.setItem('vibee-tracks-v17', JSON.stringify([{ id: 'track' }]))

    const migrated = runEditorStorageUpgrades(storage)

    expect(migrated).toEqual([
      'vibee-tracks-v17 -> vibee-tracks-v18',
      'vibee-assets-v14 -> vibee-assets-v15',
      'vibee-templates -> vibee-templates-v2',
      'vibee-selected-template -> vibee-selected-template-v2',
    ])
    expect(storage.getItem('vibee-tracks-v17')).toBeNull()
    expect(storage.getItem('vibee-assets-v14')).toBeNull()
    expect(storage.getItem('vibee-templates')).toBeNull()
    expect(storage.getItem('vibee-selected-template')).toBeNull()

    expect(JSON.parse(storage.getItem('vibee-tracks-v18') as string)).toEqual([
      { id: 'track' },
    ])
    expect(
      JSON.parse(storage.getItem('vibee-assets-v15') as string)[0].url
    ).toBe('/audio/music/bgmusic.mp3')
    expect(
      JSON.parse(storage.getItem('vibee-templates-v2') as string)[0]
        .defaultProps.coverImage
    ).toBe('/covers/poster.jpeg')
    expect(
      JSON.parse(storage.getItem('vibee-selected-template-v2') as string)
    ).toBe('vibee-reel-1')
  })

  it('drops invalid JSON instead of copying a broken value forward', () => {
    const storage = new MemoryStorage()
    storage.setItem('vibee-assets-v14', '{not json')

    const migrated = runEditorStorageUpgrades(storage)

    expect(migrated).toEqual(['vibee-assets-v14 -> dropped invalid'])
    expect(storage.getItem('vibee-assets-v14')).toBeNull()
    expect(storage.getItem('vibee-assets-v15')).toBeNull()
  })

  it('never overwrites an existing new-key value', () => {
    const storage = new MemoryStorage()
    storage.setItem('vibee-tracks-v18', JSON.stringify([{ id: 'new' }]))
    storage.setItem('vibee-tracks-v17', JSON.stringify([{ id: 'old' }]))

    runEditorStorageUpgrades(storage)

    expect(JSON.parse(storage.getItem('vibee-tracks-v18') as string)).toEqual([
      { id: 'new' },
    ])
    // The stale old key is left untouched; a new key means the upgrade ran.
    expect(storage.getItem('vibee-tracks-v17')).toBe('[{"id":"old"}]')
  })

  it('exposes the versioned editor upgrades as data', () => {
    expect(EDITOR_KEY_UPGRADES.map(u => u.from)).toContain('vibee-tracks-v17')
    expect(EDITOR_KEY_UPGRADES.map(u => u.to)).toContain('vibee-tracks-v18')
  })
})
