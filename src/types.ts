/**
 * Configuration for cinematic frame generation
 */
export interface GenerationConfig {
  /** Path to the reference image file */
  referenceImagePath: string
  /** Base prompt for all frames */
  basePrompt: string
  /** Number of frames to generate */
  frameCount: number
  /** Number of variants per frame */
  variantsPerFrame: number
  /** Output directory (optional, will be auto-generated if not provided) */
  outputDirectory?: string
  /** Image width (default: 1280) */
  width?: number
  /** Image height (default: 720) */
  height?: number
  /** Aspect ratio (default: "16:9") */
  aspectRatio?: string
  /** Whether to generate HTML gallery (default: true) */
  generateGallery?: boolean
  /** Number of inference steps (default: 28) */
  numInferenceSteps?: number
  /** Guidance scale (default: 3.5) */
  guidanceScale?: number
}

/**
 * Result of a single variant generation
 */
export interface VariantResult {
  /** Index of the variant (1-based) */
  variantIndex: number
  /** Whether generation was successful */
  success: boolean
  /** Generated filename (if successful) */
  filename?: string
  /** Full filepath (if successful) */
  filepath?: string
  /** Error message (if failed) */
  error?: string
  /** Generation time in milliseconds */
  generationTime?: number
}

/**
 * Result of a single frame generation
 */
export interface FrameResult {
  /** Index of the frame (1-based) */
  frameIndex: number
  /** Title of the frame */
  title: string
  /** Prompt used for generation */
  prompt: string
  /** Results of all variants */
  variants: VariantResult[]
  /** Number of successful variants */
  successfulVariants: number
  /** Number of failed variants */
  failedVariants: number
}

/**
 * Complete generation result
 */
export interface GenerationResult {
  /** Whether overall generation was successful */
  success: boolean
  /** Total number of frames attempted */
  totalFrames: number
  /** Number of frames with at least one successful variant */
  successfulFrames: number
  /** Number of frames with all variants failed */
  failedFrames: number
  /** Total number of variants attempted */
  totalVariants: number
  /** Number of successful variants */
  successfulVariants: number
  /** Path to output directory */
  outputPath: string
  /** Path to HTML gallery (if generated) */
  galleryPath?: string
  /** Total execution time in milliseconds */
  executionTime: number
  /** Detailed results for each frame */
  frames: FrameResult[]
  /** Configuration used for generation */
  config: GenerationConfig
}

/**
 * Progress callback functions
 */
export interface ProgressCallbacks {
  /** Called when starting a frame */
  onFrameStart?: (frameIndex: number, total: number) => void
  /** Called when a variant is completed */
  onVariantComplete?: (
    frameIndex: number,
    variantIndex: number,
    result: VariantResult
  ) => void
  /** Called when a frame is completed */
  onFrameComplete?: (frameIndex: number, result: FrameResult) => void
  /** Called when all generation is completed */
  onComplete?: (result: GenerationResult) => void
  /** Called when an error occurs */
  onError?: (error: Error, context: any) => void
}

/**
 * Style preset configuration
 */
export interface StylePreset {
  /** Name of the style preset */
  name: string
  /** Base prompt for this style */
  basePrompt: string
  /** Technical parameters */
  technicalParams: {
    width: number
    height: number
    aspectRatio: string
    guidanceScale: number
    numInferenceSteps: number
  }
}

/**
 * Internal API response type
 */
export interface FluxApiResponse {
  /** Array of generated image URLs */
  urls: string[]
}

/**
 * Gallery data for HTML generation
 */
export interface GalleryData {
  /** Title of the gallery */
  title: string
  /** Description */
  description: string
  /** Generation statistics */
  stats: {
    totalFrames: number
    totalVariants: number
    successRate: number
    executionTime: number
  }
  /** Frame data */
  frames: GalleryFrame[]
}

/**
 * Frame data for gallery
 */
export interface GalleryFrame {
  /** Frame index */
  index: number
  /** Frame title */
  title: string
  /** Prompt used */
  prompt: string
  /** Variant images */
  variants: GalleryVariant[]
}

/**
 * Variant data for gallery
 */
export interface GalleryVariant {
  /** Variant index */
  index: number
  /** Filename */
  filename: string
  /** Whether generation was successful */
  success: boolean
}
