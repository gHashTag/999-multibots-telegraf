/**
 * Vibe Reels Template Factory
 *
 * System for generating 100+ variations of talking head Instagram Reels
 * with configurable avatar positions, hooks, captions, and B-roll patterns.
 *
 * @example
 * ```ts
 * import { generateVariations, loadTemplate } from './factory';
 *
 * const template = loadTemplate('talking-head');
 * const result = generateVariations(template, { limit: 100 });
 * console.log(`Generated ${result.variants.length} variants`);
 * ```
 */

// Types
export * from './types'

// Schemas
export * from './schemas'

// Variation Generator
export {
  generateVariations,
  getVariantById,
  filterByAxis,
  getTopVariants,
  sampleVariants,
  estimateRenderCost,
  type GeneratorOptions,
  type GeneratorResult,
  type GeneratorStats,
} from './VariationGenerator'

// Factory Component
export {
  FactoryTalkingHead,
  FactoryTalkingHeadSchema,
  type FactoryTalkingHeadProps,
} from './TemplateFactory'

// Composable Parts
export * from './parts'

// Template loader
import type { TemplateDefinition } from './types'
import { validateTemplate } from './schemas'
import * as FACTORY from '../spec/reel-factory.gen'

/**
 * THE FACTORY, BUILT FROM ITS SPEC.
 *
 * A template JSON is a second source: it quickly grows values nobody
 * re-generated from the spec. The definition below therefore takes every
 * axis, every bound and every default from reel-factory.gen.ts, and the
 * factory's composition still reads the same generated module.
 */
export const FACTORY_TEMPLATE: TemplateDefinition = {
  id: FACTORY.ID,
  name: 'Reel Factory',
  description:
    'One talking-head reel engine: lipsync, B-roll, hook and captions are props.',
  category: 'talking-head',
  version: `${FACTORY.VERSION}.0.0`,
  dimensions: {
    width: FACTORY.FRAME_WIDTH,
    height: FACTORY.FRAME_HEIGHT,
    fps: FACTORY.FPS,
  },
  duration: {
    minSeconds: FACTORY.DURATION_MIN_SEC,
    maxSeconds: FACTORY.DURATION_MAX_SEC,
    recommendedSeconds: FACTORY.FALLBACK_DURATION_SEC,
  },
  safeZones: {
    top: FACTORY.SAFE_TOP_PX,
    bottom: FACTORY.SAFE_BOTTOM_PX,
    left: FACTORY.SAFE_LEFT_PX,
    right: FACTORY.SAFE_RIGHT_PX,
  },
  axes: {
    avatarPosition: {
      name: 'Avatar Position',
      description: 'Where the speaking avatar appears on screen',
      values: [...FACTORY.AVATAR_POSITIONS],
      default: FACTORY.DEFAULT_AVATAR_POSITION,
    },
    hookStyle: {
      name: 'Hook Style',
      description: 'Opening animation style',
      values: [...FACTORY.HOOK_STYLES],
      default: FACTORY.DEFAULT_HOOK_STYLE,
    },
    captionStyle: {
      name: 'Caption Style',
      description: 'How captions are animated',
      values: [...FACTORY.CAPTION_STYLES],
      default: FACTORY.DEFAULT_CAPTION_STYLE,
    },
    bRollPattern: {
      name: 'B-Roll Pattern',
      description: 'How B-roll clips are distributed',
      values: [...FACTORY.BROLL_PATTERNS],
      default: FACTORY.DEFAULT_BROLL_PATTERN,
    },
  },
  excludeCombinations: [],
  defaultProps: {
    lipSyncVideo: FACTORY.DEFAULT_LIPSYNC,
    backgroundVideos: [...FACTORY.DEFAULT_BROLLS],
    avatarPosition: FACTORY.DEFAULT_AVATAR_POSITION,
    circleSizePercent: FACTORY.DEFAULT_CIRCLE_SIZE_PCT,
    circleBottomPercent: FACTORY.DEFAULT_CIRCLE_BOTTOM_PCT,
    circleLeftPx: FACTORY.DEFAULT_CIRCLE_LEFT_PX,
    hookStyle: FACTORY.DEFAULT_HOOK_STYLE,
    hookText: '',
    hookDuration: FACTORY.DEFAULT_HOOK_DURATION_SEC,
    captionStyle: FACTORY.DEFAULT_CAPTION_STYLE,
    captions: [],
    captionPosition: FACTORY.DEFAULT_CAPTION_POSITION,
    captionFontSize: FACTORY.DEFAULT_CAPTION_FONT_SIZE,
    captionFontColor: FACTORY.DEFAULT_CAPTION_FONT_COLOR,
    captionHighlightColor: FACTORY.DEFAULT_CAPTION_HIGHLIGHT_COLOR,
    bRollPattern: FACTORY.DEFAULT_BROLL_PATTERN,
    bRollDuration: FACTORY.DEFAULT_BROLL_DURATION_SEC,
    bRollGapDuration: FACTORY.DEFAULT_BROLL_GAP_SEC,
    vignetteStrength: FACTORY.DEFAULT_VIGNETTE_STRENGTH,
    colorCorrection: FACTORY.DEFAULT_COLOR_CORRECTION,
    musicVolume: FACTORY.DEFAULT_MUSIC_VOLUME,
    filmGrainOpacity: FACTORY.DEFAULT_FILM_GRAIN_OPACITY,
    glassMorphism: FACTORY.DEFAULT_GLASS_MORPHISM,
    coverDuration: FACTORY.DEFAULT_COVER_DURATION_SEC,
  },
}

/**
 * Available template IDs
 */
export const TEMPLATE_IDS = [FACTORY.ID] as const
export type TemplateId = (typeof TEMPLATE_IDS)[number]

const TEMPLATES = {
  [FACTORY.ID]: FACTORY_TEMPLATE,
} as Record<TemplateId, TemplateDefinition>

/**
 * Load a template by ID: the spec-built definition, validated before use.
 */
export function loadTemplate(id: TemplateId): TemplateDefinition {
  const data = TEMPLATES[id]
  if (!data) {
    throw new Error(`Template not found: ${id}`)
  }

  const result = validateTemplate(data)
  if (!result.success) {
    throw new Error(`Invalid template ${id}: ${result.error.message}`)
  }

  return result.data as TemplateDefinition
}

/**
 * List all available templates
 */
export function listTemplates(): TemplateId[] {
  return [...TEMPLATE_IDS]
}

/**
 * Get template metadata without full validation
 */
export function getTemplateInfo(id: TemplateId): {
  id: string
  name: string
  description: string
  version: string
} {
  const data = TEMPLATES[id]
  if (!data) {
    throw new Error(`Template not found: ${id}`)
  }

  return {
    id: data.id,
    name: data.name,
    description: data.description,
    version: data.version,
  }
}
