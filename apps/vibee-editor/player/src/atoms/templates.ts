// ===============================
// Templates Atoms - Video templates management
// ===============================

import { atom, type Getter, type Setter, type SetStateAction } from 'jotai'
import { atomWithStorage } from 'jotai/utils'
import type {
  Asset,
  Track,
  CaptionItem,
  CaptionStyle,
  AvatarAnimation,
  AvatarBorderEffect,
} from '@vibee/atoms'
import {
  STORAGE_KEYS,
  DEFAULT_MUSIC_VOLUME,
  DEFAULT_SPLIT_AVATAR,
  DEFAULT_FULLSCREEN_AVATAR,
  DEFAULT_AVATAR_CONFIG,
  DEFAULT_VIGNETTE_STRENGTH,
  DEFAULT_COLOR_CORRECTION,
  DEFAULT_CAPTIONS,
  DEFAULT_ASSETS,
  DEFAULT_TRACKS,
  BACKGROUND_ASSET_URLS,
  REAL_MUSIC_URL,
  REAL_COVER_URL,
  assetsAtom,
  tracksAtom,
} from '@vibee/atoms'
import {
  // Media
  lipSyncVideoAtom,
  coverImageAtom,
  backgroundMusicAtom,
  musicVolumeAtom,
  coverDurationAtom,
  // Effects
  vignetteStrengthAtom,
  colorCorrectionAtom,
  // Legacy avatar settings
  circleSizePercentAtom,
  circleBottomPercentAtom,
  circleLeftPercentAtom,
  faceOffsetXAtom,
  faceOffsetYAtom,
  faceScaleAtom,
  isCircleAvatarAtom,
  avatarBorderRadiusAtom,
  // Split/Fullscreen mode settings (CONSOLIDATED)
  type AvatarModeSettings,
  splitAvatarSettingsAtom,
  fullscreenAvatarSettingsAtom,
  // Animation
  avatarAnimationAtom,
  // Border effect
  avatarBorderEffectAtom,
  avatarBorderColorAtom,
  avatarBorderColor2Atom,
  avatarBorderWidthAtom,
  avatarBorderIntensityAtom,
  // Captions
  captionsAtom,
  captionStyleAtom,
  showCaptionsAtom,
} from './derived/templateProps'

// ===============================
// Per-Template Settings Interface
// ===============================

export interface TemplateSettings {
  // Media
  lipSyncVideo?: string
  coverImage?: string
  backgroundMusic?: string
  musicVolume?: number
  coverDuration?: number
  // Effects
  vignetteStrength?: number
  colorCorrection?: number
  // Legacy avatar settings
  circleSizePercent?: number
  circleBottomPercent?: number
  circleLeftPercent?: number
  faceOffsetX?: number
  faceOffsetY?: number
  faceScale?: number
  isCircleAvatar?: boolean
  avatarBorderRadius?: number
  // Avatar mode settings (CONSOLIDATED - replaces 12 individual settings)
  splitAvatarSettings?: AvatarModeSettings
  fullscreenAvatarSettings?: AvatarModeSettings
  // Animation
  avatarAnimation?: AvatarAnimation
  // Border effect
  avatarBorderEffect?: AvatarBorderEffect
  avatarBorderColor?: string
  avatarBorderColor2?: string
  avatarBorderWidth?: number
  avatarBorderIntensity?: number
  // Captions
  captions?: CaptionItem[]
  captionStyle?: CaptionStyle
  showCaptions?: boolean
}

// ===============================
// Helper Functions
// ===============================

/**
 * Capture current settings from all atoms
 */
export function captureCurrentSettings(get: Getter): TemplateSettings {
  return {
    // Media
    lipSyncVideo: get(lipSyncVideoAtom),
    coverImage: get(coverImageAtom),
    backgroundMusic: get(backgroundMusicAtom),
    musicVolume: get(musicVolumeAtom),
    coverDuration: get(coverDurationAtom),
    // Effects
    vignetteStrength: get(vignetteStrengthAtom),
    colorCorrection: get(colorCorrectionAtom),
    // Legacy avatar settings
    circleSizePercent: get(circleSizePercentAtom),
    circleBottomPercent: get(circleBottomPercentAtom),
    circleLeftPercent: get(circleLeftPercentAtom),
    faceOffsetX: get(faceOffsetXAtom),
    faceOffsetY: get(faceOffsetYAtom),
    faceScale: get(faceScaleAtom),
    isCircleAvatar: get(isCircleAvatarAtom),
    avatarBorderRadius: get(avatarBorderRadiusAtom),
    // Avatar mode settings (CONSOLIDATED - 12 → 2)
    splitAvatarSettings: { ...get(splitAvatarSettingsAtom) },
    fullscreenAvatarSettings: { ...get(fullscreenAvatarSettingsAtom) },
    // Animation
    avatarAnimation: get(avatarAnimationAtom),
    // Border effect
    avatarBorderEffect: get(avatarBorderEffectAtom),
    avatarBorderColor: get(avatarBorderColorAtom),
    avatarBorderColor2: get(avatarBorderColor2Atom),
    avatarBorderWidth: get(avatarBorderWidthAtom),
    avatarBorderIntensity: get(avatarBorderIntensityAtom),
    // Captions
    captions: get(captionsAtom),
    captionStyle: get(captionStyleAtom),
    showCaptions: get(showCaptionsAtom),
  }
}

/**
 * Apply settings to all atoms
 */
export function applySettings(set: Setter, settings: TemplateSettings): void {
  // Media
  if (settings.lipSyncVideo !== undefined)
    set(lipSyncVideoAtom, settings.lipSyncVideo)
  if (settings.coverImage !== undefined)
    set(coverImageAtom, realCover(settings.coverImage) ?? settings.coverImage)
  if (settings.backgroundMusic !== undefined)
    set(
      backgroundMusicAtom,
      realMusic(settings.backgroundMusic) ?? settings.backgroundMusic
    )
  if (settings.musicVolume !== undefined)
    set(musicVolumeAtom, settings.musicVolume)
  if (settings.coverDuration !== undefined)
    set(coverDurationAtom, settings.coverDuration)
  // Effects
  if (settings.vignetteStrength !== undefined)
    set(vignetteStrengthAtom, settings.vignetteStrength)
  if (settings.colorCorrection !== undefined)
    set(colorCorrectionAtom, settings.colorCorrection)
  // Legacy avatar settings
  if (settings.circleSizePercent !== undefined)
    set(circleSizePercentAtom, settings.circleSizePercent)
  if (settings.circleBottomPercent !== undefined)
    set(circleBottomPercentAtom, settings.circleBottomPercent)
  if (settings.circleLeftPercent !== undefined)
    set(circleLeftPercentAtom, settings.circleLeftPercent)
  if (settings.faceOffsetX !== undefined)
    set(faceOffsetXAtom, settings.faceOffsetX)
  if (settings.faceOffsetY !== undefined)
    set(faceOffsetYAtom, settings.faceOffsetY)
  if (settings.faceScale !== undefined) set(faceScaleAtom, settings.faceScale)
  if (settings.isCircleAvatar !== undefined)
    set(isCircleAvatarAtom, settings.isCircleAvatar)
  if (settings.avatarBorderRadius !== undefined)
    set(avatarBorderRadiusAtom, settings.avatarBorderRadius)
  // Avatar mode settings (CONSOLIDATED - 12 → 2)
  if (settings.splitAvatarSettings !== undefined)
    set(
      splitAvatarSettingsAtom,
      settings.splitAvatarSettings as SetStateAction<AvatarModeSettings>
    )
  if (settings.fullscreenAvatarSettings !== undefined)
    set(
      fullscreenAvatarSettingsAtom,
      settings.fullscreenAvatarSettings as SetStateAction<AvatarModeSettings>
    )
  // Animation
  if (settings.avatarAnimation !== undefined)
    set(avatarAnimationAtom, settings.avatarAnimation)
  // Border effect
  if (settings.avatarBorderEffect !== undefined)
    set(avatarBorderEffectAtom, settings.avatarBorderEffect)
  if (settings.avatarBorderColor !== undefined)
    set(avatarBorderColorAtom, settings.avatarBorderColor)
  if (settings.avatarBorderColor2 !== undefined)
    set(avatarBorderColor2Atom, settings.avatarBorderColor2)
  if (settings.avatarBorderWidth !== undefined)
    set(avatarBorderWidthAtom, settings.avatarBorderWidth)
  if (settings.avatarBorderIntensity !== undefined)
    set(avatarBorderIntensityAtom, settings.avatarBorderIntensity)
  // Captions
  if (settings.captions !== undefined) set(captionsAtom, settings.captions)
  if (settings.captionStyle !== undefined)
    set(captionStyleAtom, settings.captionStyle)
  if (settings.showCaptions !== undefined)
    set(showCaptionsAtom, settings.showCaptions)
}

export interface Template {
  id: string
  name: string
  description: string
  thumbnail?: string
  compositionId: string
  // Default props for the template
  defaultProps: Record<string, unknown>
  // Assets used in the template
  assets?: Asset[]
  // Tracks (timeline items)
  tracks?: Track[]
  // Created timestamp
  createdAt?: number
  // Is user-created (can be deleted)
  isUserCreated?: boolean
}

const BUILT_IN_BASE_TEMPLATE_ID = 'vibee-reel-1'

/** Dead asset paths from older persisted state, repaired on apply. */
const realMusic = (url?: string): string | undefined =>
  url && url.startsWith('/music/') ? REAL_MUSIC_URL : url

const realCover = (url?: string): string | undefined =>
  url === '/covers/cover.jpeg' ? REAL_COVER_URL : url

// Caption style used across templates
const BASE_CAPTION_STYLE = {
  fontSize: 70,
  textColor: '#FFFF00',
  highlightColor: '#00ff88',
  backgroundColor: '#00000099',
  bottomPercent: 20,
  maxWidthPercent: 85,
  fontWeight: 900,
  showShadow: true,
  fontId: 'Montserrat',
  fontFamily: 'Montserrat',
}

// Default built-in templates
const DEFAULT_TEMPLATES: Template[] = [
  {
    id: 'vibee-reel-1',
    name: 'Trinity S³AI Reel 1',
    description: 'Split-screen talking head with B-roll, lipsync and captions',
    compositionId: 'SplitTalkingHead',
    defaultProps: {
      lipSyncVideo: '/lipsync/lipsync.mp4',
      coverImage: REAL_COVER_URL,
      backgroundMusic: REAL_MUSIC_URL,
      backgroundVideos: BACKGROUND_ASSET_URLS,
      captions: DEFAULT_CAPTIONS,
      splitRatio: 0.5,
      musicVolume: DEFAULT_MUSIC_VOLUME,
      showCaptions: true,
      splitAvatarSettings: DEFAULT_SPLIT_AVATAR,
      fullscreenAvatarSettings: DEFAULT_FULLSCREEN_AVATAR,
      vignetteStrength: DEFAULT_VIGNETTE_STRENGTH,
      colorCorrection: DEFAULT_COLOR_CORRECTION,
      avatarAnimation: 'pop',
      avatarBorderEffect: 'none',
      avatarBorderColor: DEFAULT_AVATAR_CONFIG.borderColor,
      avatarBorderColor2: DEFAULT_AVATAR_CONFIG.borderColor2,
      avatarBorderWidth: DEFAULT_AVATAR_CONFIG.borderWidth,
      avatarBorderIntensity: DEFAULT_AVATAR_CONFIG.borderIntensity,
    },
    assets: DEFAULT_ASSETS,
    tracks: DEFAULT_TRACKS,
    isUserCreated: false,
  },
  {
    name: 'Trinity S³AI Reel 1',
    description: 'Created from Trinity S³AI Reel',
    compositionId: 'SplitTalkingHead',
    defaultProps: {
      lipSyncVideo: '/lipsync/lipsync.mp4',
      coverImage: REAL_COVER_URL,
      backgroundMusic: REAL_MUSIC_URL,
      backgroundVideos: BACKGROUND_ASSET_URLS,
      musicVolume: 0.06,
      coverDuration: 0.5,
      vignetteStrength: 0.7,
      colorCorrection: 1.2,
      circleSizePercent: 25.2,
      circleBottomPercent: 0,
      circleLeftPercent: 0,
      captions: DEFAULT_CAPTIONS,
      captionStyle: BASE_CAPTION_STYLE,
      showCaptions: true,
      faceOffsetX: 0,
      faceOffsetY: 0,
      faceScale: 1,
      isCircleAvatar: true,
      avatarBorderRadius: 50,
      splitCircleSize: 47,
      splitPositionX: 0,
      splitPositionY: -14,
      splitFaceScale: 1,
      splitIsCircle: true,
      splitBorderRadius: 50,
      fullscreenCircleSize: 52,
      fullscreenPositionX: 0,
      fullscreenPositionY: 0,
      fullscreenFaceScale: 1,
      fullscreenIsCircle: false,
      fullscreenBorderRadius: 0,
      avatarAnimation: 'pop',
      avatarBorderEffect: 'none',
      avatarBorderColor: '#FFD700',
      avatarBorderColor2: '#FF6B6B',
      avatarBorderWidth: 4,
      avatarBorderIntensity: 1,
    },
    assets: DEFAULT_ASSETS,
    tracks: DEFAULT_TRACKS,
    id: 'user-template-1770289060811',
    createdAt: 1770289060811,
    isUserCreated: true,
  },
]

// Available templates - persisted in localStorage
export const templatesAtom = atomWithStorage<Template[]>(
  STORAGE_KEYS.templates,
  DEFAULT_TEMPLATES
)

// Currently selected template ID
export const selectedTemplateIdAtom = atomWithStorage<string | null>(
  STORAGE_KEYS.selectedTemplate,
  'vibee-reel-1'
)

// Per-template settings — baked production defaults for base template
const DEFAULT_TEMPLATE_SETTINGS: Record<string, TemplateSettings> = {
  'vibee-reel-1': {
    lipSyncVideo: '/lipsync/lipsync.mp4',
    coverImage: REAL_COVER_URL,
    backgroundMusic: REAL_MUSIC_URL,
    musicVolume: 0.06,
    coverDuration: 0.5,
    vignetteStrength: 0.7,
    colorCorrection: 1.2,
    circleSizePercent: 25.2,
    circleBottomPercent: 0,
    circleLeftPercent: 0,
    faceOffsetX: 0,
    faceOffsetY: 0,
    faceScale: 1,
    isCircleAvatar: true,
    avatarBorderRadius: 50,
    splitAvatarSettings: {
      circleSize: 47,
      positionX: 0,
      positionY: -14,
      faceScale: 1,
      isCircle: true,
      borderRadius: 50,
      faceOffsetX: 0,
      faceOffsetY: 0,
    },
    fullscreenAvatarSettings: {
      circleSize: 52,
      positionX: 0,
      positionY: 0,
      faceScale: 1,
      isCircle: false,
      borderRadius: 0,
      faceOffsetX: 0,
      faceOffsetY: 0,
    },
    avatarAnimation: 'pop',
    avatarBorderEffect: 'none',
    avatarBorderColor: '#FFD700',
    avatarBorderColor2: '#FF6B6B',
    avatarBorderWidth: 4,
    avatarBorderIntensity: 1,
    captionStyle: {
      fontSize: 70,
      textColor: '#FFFF00',
      highlightColor: '#00ff88',
      backgroundColor: '#00000099',
      bottomPercent: 20,
      maxWidthPercent: 85,
      fontWeight: 900,
      showShadow: true,
      fontId: 'Montserrat',
      fontFamily: 'Montserrat',
    },
    showCaptions: true,
    captions: DEFAULT_CAPTIONS,
  },
}

// Per-template settings storage
export const templateSettingsAtom = atomWithStorage<
  Record<string, TemplateSettings>
>(STORAGE_KEYS.templateSettings, DEFAULT_TEMPLATE_SETTINGS)

// Derived: Get selected template
export const selectedTemplateAtom = atom(get => {
  const templates = get(templatesAtom)
  const selectedId = get(selectedTemplateIdAtom)
  return templates.find(t => t.id === selectedId) || templates[0]
})

// Action: Select template (with save/load settings)
export const selectTemplateAtom = atom(null, (get, set, templateId: string) => {
  const templates = get(templatesAtom)
  const template = templates.find(t => t.id === templateId)
  if (!template) return

  const currentId = get(selectedTemplateIdAtom)

  // 1. Save current settings to the old template
  if (currentId && currentId !== templateId) {
    const currentSettings = captureCurrentSettings(get)
    const allSettings = get(templateSettingsAtom)
    set(templateSettingsAtom, {
      ...allSettings,
      [currentId]: currentSettings,
    })
  }

  // 2. Load settings from the new template
  const allSettings = get(templateSettingsAtom)
  const savedSettings = allSettings[templateId]

  if (savedSettings) {
    // Use saved settings
    applySettings(set, savedSettings)
  } else if (template.defaultProps) {
    // Use default props for new template
    applySettings(set, template.defaultProps as TemplateSettings)
  }

  // A template is not only settings: its media and timeline are what make it
  // visible in the editor. Without this, a canon card could look full while
  // the canvas had no lipsync and the timeline had no tracks.
  const isBuiltInBase = template.id === BUILT_IN_BASE_TEMPLATE_ID
  const templateTracks =
    template.tracks && template.tracks.length > 0
      ? template.tracks
      : isBuiltInBase
        ? DEFAULT_TRACKS
        : null
  const templateAssets =
    template.assets && template.assets.length > 0
      ? template.assets
      : isBuiltInBase
        ? DEFAULT_ASSETS
        : null

  if (templateTracks) {
    // A copy, not the stored constant: the editor owns its tracks from here on.
    set(tracksAtom, JSON.parse(JSON.stringify(templateTracks)))
    if (templateAssets) {
      const byId = new Map(get(assetsAtom).map(a => [a.id, a]))
      for (const asset of templateAssets) byId.set(asset.id, asset)
      set(assetsAtom, [...byId.values()])
    }
  } else if (templateAssets) {
    set(assetsAtom, templateAssets)
  }

  // 3. Set new template ID
  set(selectedTemplateIdAtom, templateId)
})

// Action: Save current settings to selected template
export const saveCurrentSettingsAtom = atom(null, (get, set) => {
  const currentId = get(selectedTemplateIdAtom)
  if (!currentId) return

  const currentSettings = captureCurrentSettings(get)
  const allSettings = get(templateSettingsAtom)
  set(templateSettingsAtom, {
    ...allSettings,
    [currentId]: currentSettings,
  })
})

// Action: Add new template
export const addTemplateAtom = atom(
  null,
  (
    get,
    set,
    newTemplate: Omit<Template, 'id' | 'createdAt' | 'isUserCreated'>
  ) => {
    const templates = get(templatesAtom)
    const id = `user-template-${Date.now()}`
    const template: Template = {
      ...newTemplate,
      id,
      createdAt: Date.now(),
      isUserCreated: true,
    }
    set(templatesAtom, [...templates, template])
    set(selectedTemplateIdAtom, id)
    return template
  }
)

// Action: Remove user-created template
export const removeTemplateAtom = atom(null, (get, set, templateId: string) => {
  const templates = get(templatesAtom)
  const template = templates.find(t => t.id === templateId)

  // Only allow removing user-created templates
  if (!template?.isUserCreated) {
    console.warn('[Templates] Cannot remove built-in template')
    return false
  }

  const newTemplates = templates.filter(t => t.id !== templateId)
  set(templatesAtom, newTemplates)

  // Select first template if current was removed
  const selectedId = get(selectedTemplateIdAtom)
  if (selectedId === templateId && newTemplates.length > 0) {
    set(selectedTemplateIdAtom, newTemplates[0].id)
  }

  return true
})

// ===============================
// Auto-Save Settings
// ===============================

/**
 * Derived atom that watches all template settings atoms.
 * Used to trigger auto-save when any setting changes.
 * Returns a hash of all settings for change detection.
 */
export const settingsWatchAtom = atom((get): string => {
  // Read all setting atoms to subscribe to them
  const settings = captureCurrentSettings(get)
  // Return JSON hash for change detection
  return JSON.stringify(settings)
})

/**
 * Action atom to save current settings to the selected template.
 * Called by useAutoSaveTemplateSettings hook with debounce.
 */
export const autoSaveSettingsAtom = atom(null, (get, set) => {
  const currentId = get(selectedTemplateIdAtom)
  if (!currentId) return

  const settings = captureCurrentSettings(get)
  set(templateSettingsAtom, prev => ({
    ...prev,
    [currentId]: settings,
  }))
  console.log('[Templates] Auto-saved settings for:', currentId)
})
