import * as fs from 'fs/promises'
import * as path from 'path'
import axios from 'axios'
import Replicate from 'replicate'
import {
  GenerationConfig,
  GenerationResult,
  FrameResult,
  VariantResult,
  ProgressCallbacks,
  GalleryData,
  GalleryFrame,
  GalleryVariant,
} from './types'

/**
 * Main function to generate cinematic frames using FLUX Kontext API
 *
 * @param config - Generation configuration
 * @param callbacks - Progress callbacks (optional)
 * @returns Promise with generation result
 */
export async function generateCinematicFrames(
  config: GenerationConfig,
  callbacks?: ProgressCallbacks
): Promise<GenerationResult> {
  const startTime = Date.now()

  try {
    // Validate configuration
    await validateConfig(config)

    // Initialize Replicate client
    const replicate = new Replicate({
      auth: process.env.REPLICATE_API_TOKEN,
    })

    // Set defaults
    const finalConfig: Required<GenerationConfig> = {
      ...config,
      width: config.width ?? 1280,
      height: config.height ?? 720,
      aspectRatio: config.aspectRatio ?? '16:9',
      generateGallery: config.generateGallery ?? true,
      numInferenceSteps: config.numInferenceSteps ?? 28,
      guidanceScale: config.guidanceScale ?? 3.5,
      outputDirectory: config.outputDirectory ?? generateOutputDirectory(),
    }

    // Create output directory
    await ensureDirectoryExists(finalConfig.outputDirectory)

    // Load and encode reference image
    const referenceImageBase64 = await loadReferenceImage(
      finalConfig.referenceImagePath
    )

    // Initialize result
    const result: GenerationResult = {
      success: false,
      totalFrames: finalConfig.frameCount,
      successfulFrames: 0,
      failedFrames: 0,
      totalVariants: finalConfig.frameCount * finalConfig.variantsPerFrame,
      successfulVariants: 0,
      outputPath: finalConfig.outputDirectory,
      executionTime: 0,
      frames: [],
      config: finalConfig,
    }

    // Generate frames
    for (
      let frameIndex = 1;
      frameIndex <= finalConfig.frameCount;
      frameIndex++
    ) {
      callbacks?.onFrameStart?.(frameIndex, finalConfig.frameCount)

      const frameResult = await generateFrame(
        frameIndex,
        finalConfig,
        referenceImageBase64,
        replicate,
        callbacks
      )

      result.frames.push(frameResult)

      if (frameResult.successfulVariants > 0) {
        result.successfulFrames++
      } else {
        result.failedFrames++
      }

      result.successfulVariants += frameResult.successfulVariants

      callbacks?.onFrameComplete?.(frameIndex, frameResult)
    }

    // Generate HTML gallery if enabled
    if (finalConfig.generateGallery) {
      result.galleryPath = await generateHtmlGallery(result)
    }

    // Calculate final statistics
    result.success = result.successfulFrames > 0
    result.executionTime = Date.now() - startTime

    callbacks?.onComplete?.(result)

    return result
  } catch (error) {
    const errorResult: GenerationResult = {
      success: false,
      totalFrames: config.frameCount,
      successfulFrames: 0,
      failedFrames: config.frameCount,
      totalVariants: config.frameCount * config.variantsPerFrame,
      successfulVariants: 0,
      outputPath: config.outputDirectory ?? '',
      executionTime: Date.now() - startTime,
      frames: [],
      config: config as Required<GenerationConfig>,
    }

    callbacks?.onError?.(error as Error, { config })
    return errorResult
  }
}

/**
 * Validate generation configuration
 */
async function validateConfig(config: GenerationConfig): Promise<void> {
  if (!config.referenceImagePath) {
    throw new Error('Reference image path is required')
  }

  if (!config.basePrompt) {
    throw new Error('Base prompt is required')
  }

  if (config.frameCount <= 0) {
    throw new Error('Frame count must be positive')
  }

  if (config.variantsPerFrame <= 0) {
    throw new Error('Variants per frame must be positive')
  }

  // Check if reference image exists
  try {
    await fs.access(config.referenceImagePath)
  } catch {
    throw new Error(`Reference image not found: ${config.referenceImagePath}`)
  }

  // Validate dimensions
  if (config.width && config.width <= 0) {
    throw new Error('Width must be positive')
  }

  if (config.height && config.height <= 0) {
    throw new Error('Height must be positive')
  }

  // Validate file path safety
  if (config.outputDirectory && !isPathSafe(config.outputDirectory)) {
    throw new Error('Unsafe output directory path')
  }
}

/**
 * Generate a single frame with all its variants
 */
async function generateFrame(
  frameIndex: number,
  config: Required<GenerationConfig>,
  referenceImageBase64: string,
  replicate: Replicate,
  callbacks?: ProgressCallbacks
): Promise<FrameResult> {
  const frameTitle = `Frame ${frameIndex}`
  const framePrompt = generateFramePrompt(config.basePrompt, frameIndex)

  const frameResult: FrameResult = {
    frameIndex,
    title: frameTitle,
    prompt: framePrompt,
    variants: [],
    successfulVariants: 0,
    failedVariants: 0,
  }

  // Generate variants for this frame
  for (
    let variantIndex = 1;
    variantIndex <= config.variantsPerFrame;
    variantIndex++
  ) {
    const variantStartTime = Date.now()

    try {
      const output = (await replicate.run(
        'black-forest-labs/flux-kontext-max',
        {
          input: {
            prompt: framePrompt,
            input_image: `data:image/jpeg;base64,${referenceImageBase64}`,
            width: config.width,
            height: config.height,
            aspect_ratio: config.aspectRatio,
            num_inference_steps: config.numInferenceSteps,
            guidance_scale: config.guidanceScale,
            num_outputs: 1,
          },
        }
      )) as string[]

      if (output && output.length > 0) {
        const imageUrl = output[0]
        const filename = generateFilename(frameIndex, variantIndex)
        const filepath = path.join(config.outputDirectory, filename)

        // Download and save image
        await downloadImage(imageUrl, filepath)

        const variantResult: VariantResult = {
          variantIndex,
          success: true,
          filename,
          filepath,
          generationTime: Date.now() - variantStartTime,
        }

        frameResult.variants.push(variantResult)
        frameResult.successfulVariants++

        callbacks?.onVariantComplete?.(frameIndex, variantIndex, variantResult)
      } else {
        throw new Error('No output received from API')
      }
    } catch (error) {
      const variantResult: VariantResult = {
        variantIndex,
        success: false,
        error: (error as Error).message,
        generationTime: Date.now() - variantStartTime,
      }

      frameResult.variants.push(variantResult)
      frameResult.failedVariants++

      callbacks?.onVariantComplete?.(frameIndex, variantIndex, variantResult)
    }
  }

  return frameResult
}

/**
 * Load and encode reference image to base64
 */
async function loadReferenceImage(imagePath: string): Promise<string> {
  try {
    const imageBuffer = await fs.readFile(imagePath)
    return imageBuffer.toString('base64')
  } catch (error) {
    throw new Error(
      `Failed to load reference image: ${(error as Error).message}`
    )
  }
}

/**
 * Download image from URL and save to file
 */
async function downloadImage(url: string, filepath: string): Promise<void> {
  try {
    const response = await axios({
      method: 'GET',
      url: url,
      responseType: 'stream',
    })

    const writer = fs.open(filepath, 'w')
    const stream = (await writer).createWriteStream()

    response.data.pipe(stream)

    return new Promise((resolve, reject) => {
      stream.on('finish', resolve)
      stream.on('error', reject)
    })
  } catch (error) {
    throw new Error(`Failed to download image: ${(error as Error).message}`)
  }
}

/**
 * Generate output directory path with timestamp
 */
function generateOutputDirectory(): string {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '_')
  return `./output/cinematic_frames_${timestamp}`
}

/**
 * Generate filename for frame variant
 */
function generateFilename(frameIndex: number, variantIndex: number): string {
  return `frame_${String(frameIndex).padStart(2, '0')}_variant_${variantIndex}.jpg`
}

/**
 * Generate prompt for specific frame
 */
function generateFramePrompt(basePrompt: string, frameIndex: number): string {
  return `${basePrompt}, frame ${frameIndex}, cinematic composition, professional quality`
}

/**
 * Ensure directory exists, create if not
 */
async function ensureDirectoryExists(dirPath: string): Promise<void> {
  try {
    await fs.access(dirPath)
  } catch {
    await fs.mkdir(dirPath, { recursive: true })
  }
}

/**
 * Check if path is safe (no path traversal)
 */
function isPathSafe(filepath: string): boolean {
  const normalized = path.normalize(filepath)
  return !normalized.includes('..')
}

/**
 * Generate HTML gallery for results
 */
async function generateHtmlGallery(result: GenerationResult): Promise<string> {
  const galleryData: GalleryData = {
    title: 'Cinematic Frame Gallery',
    description: 'Generated using FLUX Kontext API',
    stats: {
      totalFrames: result.totalFrames,
      totalVariants: result.totalVariants,
      successRate: Math.round(
        (result.successfulVariants / result.totalVariants) * 100
      ),
      executionTime: result.executionTime,
    },
    frames: result.frames.map(frame => ({
      index: frame.frameIndex,
      title: frame.title,
      prompt: frame.prompt,
      variants: frame.variants
        .filter(v => v.success)
        .map(v => ({
          index: v.variantIndex,
          filename: v.filename!,
          success: v.success,
        })),
    })),
  }

  const htmlContent = generateHtmlContent(galleryData)
  const galleryPath = path.join(result.outputPath, 'gallery.html')

  await fs.writeFile(galleryPath, htmlContent)

  return galleryPath
}

/**
 * Generate HTML content for gallery
 */
function generateHtmlContent(data: GalleryData): string {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${data.title}</title>
    <style>
        body {
            font-family: Arial, sans-serif;
            background: linear-gradient(135deg, #0f0f23 0%, #1a1a2e 100%);
            color: white;
            margin: 0;
            padding: 20px;
        }
        .header {
            text-align: center;
            margin-bottom: 40px;
        }
        .stats {
            display: flex;
            justify-content: center;
            gap: 20px;
            margin: 20px 0;
        }
        .stat-item {
            background: rgba(255,255,255,0.1);
            padding: 10px 20px;
            border-radius: 10px;
        }
        .gallery {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
            gap: 30px;
        }
        .frame-card {
            background: rgba(255,255,255,0.05);
            border-radius: 15px;
            padding: 20px;
        }
        .frame-title {
            font-size: 1.2em;
            margin-bottom: 10px;
            color: #ffd700;
        }
        .variants {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
            gap: 10px;
            margin: 15px 0;
        }
        .variant img {
            width: 100%;
            border-radius: 8px;
        }
        .prompt {
            font-size: 0.9em;
            opacity: 0.7;
            margin-top: 10px;
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>${data.title}</h1>
        <p>${data.description}</p>
        <div class="stats">
            <div class="stat-item">Frames: ${data.stats.totalFrames}</div>
            <div class="stat-item">Variants: ${data.stats.totalVariants}</div>
            <div class="stat-item">Success: ${data.stats.successRate}%</div>
            <div class="stat-item">Time: ${Math.round(data.stats.executionTime / 1000)}s</div>
        </div>
    </div>
    
    <div class="gallery">
        ${data.frames
          .map(
            frame => `
            <div class="frame-card">
                <div class="frame-title">${frame.title}</div>
                <div class="variants">
                    ${frame.variants
                      .map(
                        variant => `
                        <div class="variant">
                            <img src="${variant.filename}" alt="Variant ${variant.index}" loading="lazy">
                        </div>
                    `
                      )
                      .join('')}
                </div>
                <div class="prompt">${frame.prompt}</div>
            </div>
        `
          )
          .join('')}
    </div>
</body>
</html>
  `
}
