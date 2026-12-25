/**
 * Cinematic Frame Generator
 * TypeScript library for generating cinematic frames using FLUX Kontext API
 *
 * @version 1.0.0
 * @author AI Agent Mode
 */

export { generateCinematicFrames } from './cinematicFrameGenerator'
export * from './types'

// Style presets
export const STYLE_PRESETS = {
  CLASSICAL: {
    name: 'Classical',
    basePrompt:
      'classical painting style, Renaissance masters technique, oil painting texture, divine atmospheric lighting',
    technicalParams: {
      width: 1280,
      height: 720,
      aspectRatio: '16:9',
      guidanceScale: 3.5,
      numInferenceSteps: 28,
    },
  },
  CINEMATIC: {
    name: 'Cinematic',
    basePrompt:
      'cinematic composition, professional cinematography, dramatic lighting, film grain, cinematic color grading',
    technicalParams: {
      width: 1920,
      height: 1080,
      aspectRatio: '16:9',
      guidanceScale: 3.0,
      numInferenceSteps: 30,
    },
  },
  PORTRAIT: {
    name: 'Portrait',
    basePrompt:
      'professional portrait photography, studio lighting, sharp focus, bokeh background',
    technicalParams: {
      width: 720,
      height: 1280,
      aspectRatio: '9:16',
      guidanceScale: 4.0,
      numInferenceSteps: 32,
    },
  },
} as const
