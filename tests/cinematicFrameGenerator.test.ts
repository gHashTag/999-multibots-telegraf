import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import * as fs from 'fs/promises'
import * as path from 'path'
import { GenerationConfig, GenerationResult } from '../src/types'
import { generateCinematicFrames } from '../src/cinematicFrameGenerator'

// Mock external dependencies
vi.mock('replicate')
vi.mock('axios')
vi.mock('fs/promises')

const mockFs = fs as any
const mockReplicate = vi.mocked(await import('replicate'))
const mockAxios = vi.mocked(await import('axios'))

describe('CinematicFrameGenerator', () => {
  let config: GenerationConfig
  let mockReplicateInstance: any

  beforeEach(() => {
    config = {
      referenceImagePath: './assets/reference.jpg',
      basePrompt: 'Test prompt',
      frameCount: 2,
      variantsPerFrame: 1,
    }

    // Setup mocks
    mockReplicateInstance = {
      run: vi.fn().mockResolvedValue(['http://example.com/image.jpg']),
    }
    mockReplicate.mockImplementation(() => mockReplicateInstance)

    mockFs.access = vi.fn().mockResolvedValue(undefined)
    mockFs.readFile = vi.fn().mockResolvedValue(Buffer.from('fake-image-data'))
    mockFs.mkdir = vi.fn().mockResolvedValue(undefined)
    mockFs.writeFile = vi.fn().mockResolvedValue(undefined)
    mockFs.open = vi.fn().mockResolvedValue({
      createWriteStream: () => ({
        on: jest.fn((event, callback) => {
          if (event === 'finish') callback()
        }),
      }),
    } as any)

    mockAxios.mockResolvedValue({
      data: {
        pipe: vi.fn(),
      },
    })

    // Mock environment
    process.env.REPLICATE_API_TOKEN = 'test-token'
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  describe('Parameter validation', () => {
    it('should reject empty reference image path', async () => {
      config.referenceImagePath = ''

      const result = await generateCinematicFrames(config)
      expect(result.success).toBe(false)
    })

    it('should reject empty base prompt', async () => {
      config.basePrompt = ''

      const result = await generateCinematicFrames(config)
      expect(result.success).toBe(false)
    })

    it('should reject negative frame count', async () => {
      config.frameCount = -1

      const result = await generateCinematicFrames(config)
      expect(result.success).toBe(false)
    })

    it('should reject zero or negative variants per frame', async () => {
      config.variantsPerFrame = 0

      const result = await generateCinematicFrames(config)
      expect(result.success).toBe(false)
    })

    it('should reject non-existent reference image', async () => {
      mockFs.access = vi.fn().mockRejectedValue(new Error('File not found'))

      const result = await generateCinematicFrames(config)
      expect(result.success).toBe(false)
    })

    it('should reject unsafe output directory paths', async () => {
      config.outputDirectory = '../../../unsafe/path'

      const result = await generateCinematicFrames(config)
      expect(result.success).toBe(false)
    })
  })

  describe('Frame and variant generation', () => {
    it('should generate the correct number of frames and variants', async () => {
      const result = await generateCinematicFrames(config)

      expect(result.totalFrames).toBe(2)
      expect(result.totalVariants).toBe(2)
      expect(result.frames).toHaveLength(2)
      expect(result.frames[0].variants).toHaveLength(1)
      expect(result.frames[1].variants).toHaveLength(1)
    })

    it('should handle multiple variants per frame', async () => {
      config.variantsPerFrame = 3

      const result = await generateCinematicFrames(config)

      expect(result.totalVariants).toBe(6) // 2 frames × 3 variants
      expect(result.frames[0].variants).toHaveLength(3)
      expect(result.frames[1].variants).toHaveLength(3)
    })

    it('should generate unique prompts for each frame', async () => {
      const result = await generateCinematicFrames(config)

      expect(result.frames[0].prompt).toContain('frame 1')
      expect(result.frames[1].prompt).toContain('frame 2')
      expect(result.frames[0].prompt).not.toBe(result.frames[1].prompt)
    })

    it('should generate proper filenames for variants', async () => {
      config.variantsPerFrame = 2

      const result = await generateCinematicFrames(config)

      expect(result.frames[0].variants[0].filename).toBe(
        'frame_01_variant_1.jpg'
      )
      expect(result.frames[0].variants[1].filename).toBe(
        'frame_01_variant_2.jpg'
      )
      expect(result.frames[1].variants[0].filename).toBe(
        'frame_02_variant_1.jpg'
      )
      expect(result.frames[1].variants[1].filename).toBe(
        'frame_02_variant_2.jpg'
      )
    })
  })

  describe('API interactions and error handling', () => {
    it('should handle API errors gracefully', async () => {
      mockReplicateInstance.run.mockRejectedValue(new Error('API Error'))

      const result = await generateCinematicFrames(config)

      expect(result.successfulVariants).toBe(0)
      expect(result.frames[0].variants[0].success).toBe(false)
      expect(result.frames[0].variants[0].error).toBe('API Error')
    })

    it('should handle empty API responses', async () => {
      mockReplicateInstance.run.mockResolvedValue([])

      const result = await generateCinematicFrames(config)

      expect(result.successfulVariants).toBe(0)
      expect(result.frames[0].variants[0].success).toBe(false)
      expect(result.frames[0].variants[0].error).toBe(
        'No output received from API'
      )
    })

    it('should handle file download errors', async () => {
      mockAxios.mockRejectedValue(new Error('Download failed'))

      const result = await generateCinematicFrames(config)

      expect(result.successfulVariants).toBe(0)
      expect(result.frames[0].variants[0].success).toBe(false)
      expect(result.frames[0].variants[0].error).toContain(
        'Failed to download image'
      )
    })

    it('should call Replicate API with correct parameters', async () => {
      await generateCinematicFrames(config)

      expect(mockReplicateInstance.run).toHaveBeenCalledWith(
        'black-forest-labs/flux-kontext-max',
        expect.objectContaining({
          input: expect.objectContaining({
            prompt: expect.stringContaining(config.basePrompt),
            input_image: expect.stringContaining('data:image/jpeg;base64,'),
            width: 1280,
            height: 720,
            aspect_ratio: '16:9',
          }),
        })
      )
    })
  })

  describe('HTML gallery generation', () => {
    it('should create gallery when enabled', async () => {
      config.generateGallery = true

      const result = await generateCinematicFrames(config)

      expect(result.galleryPath).toBeDefined()
      expect(mockFs.writeFile).toHaveBeenCalledWith(
        expect.stringContaining('gallery.html'),
        expect.stringContaining('<!DOCTYPE html>')
      )
    })

    it('should not create gallery when disabled', async () => {
      config.generateGallery = false

      const result = await generateCinematicFrames(config)

      expect(result.galleryPath).toBeUndefined()
    })

    it('should include correct statistics in gallery', async () => {
      const result = await generateCinematicFrames(config)

      const galleryCall = mockFs.writeFile.mock.calls.find(call =>
        call[0].toString().includes('gallery.html')
      )

      expect(galleryCall).toBeDefined()
      const htmlContent = galleryCall![1] as string
      expect(htmlContent).toContain('Frames: 2')
      expect(htmlContent).toContain('Variants: 2')
    })
  })

  describe('Progress callbacks', () => {
    it('should call progress callbacks correctly', async () => {
      const callbacks = {
        onFrameStart: vi.fn(),
        onVariantComplete: vi.fn(),
        onFrameComplete: vi.fn(),
        onComplete: vi.fn(),
      }

      const result = await generateCinematicFrames(config, callbacks)

      expect(callbacks.onFrameStart).toHaveBeenCalledTimes(2)
      expect(callbacks.onVariantComplete).toHaveBeenCalledTimes(2)
      expect(callbacks.onFrameComplete).toHaveBeenCalledTimes(2)
      expect(callbacks.onComplete).toHaveBeenCalledTimes(1)
      expect(callbacks.onComplete).toHaveBeenCalledWith(result)
    })

    it('should call error callback on failures', async () => {
      mockFs.access = vi.fn().mockRejectedValue(new Error('File not found'))

      const callbacks = {
        onError: vi.fn(),
      }

      await generateCinematicFrames(config, callbacks)

      expect(callbacks.onError).toHaveBeenCalledWith(
        expect.any(Error),
        expect.objectContaining({ config })
      )
    })
  })

  describe('Result reporting', () => {
    it('should return comprehensive generation report', async () => {
      const result = await generateCinematicFrames(config)

      expect(result).toMatchObject({
        success: expect.any(Boolean),
        totalFrames: expect.any(Number),
        successfulFrames: expect.any(Number),
        failedFrames: expect.any(Number),
        totalVariants: expect.any(Number),
        successfulVariants: expect.any(Number),
        outputPath: expect.any(String),
        executionTime: expect.any(Number),
        frames: expect.any(Array),
        config: expect.any(Object),
      })
    })

    it('should calculate statistics correctly', async () => {
      const result = await generateCinematicFrames(config)

      expect(result.totalFrames).toBe(config.frameCount)
      expect(result.totalVariants).toBe(
        config.frameCount * config.variantsPerFrame
      )
      expect(result.successfulFrames + result.failedFrames).toBe(
        result.totalFrames
      )
      expect(result.frames).toHaveLength(result.totalFrames)
    })

    it('should mark generation as successful if any variants succeed', async () => {
      const result = await generateCinematicFrames(config)

      expect(result.success).toBe(true)
      expect(result.successfulFrames).toBeGreaterThan(0)
    })

    it('should track execution time', async () => {
      const result = await generateCinematicFrames(config)

      expect(result.executionTime).toBeGreaterThan(0)
    })
  })

  describe('Default values', () => {
    it('should apply default dimensions', async () => {
      const result = await generateCinematicFrames(config)

      expect(result.config.width).toBe(1280)
      expect(result.config.height).toBe(720)
      expect(result.config.aspectRatio).toBe('16:9')
    })

    it('should apply default API parameters', async () => {
      await generateCinematicFrames(config)

      expect(mockReplicateInstance.run).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          input: expect.objectContaining({
            num_inference_steps: 28,
            guidance_scale: 3.5,
          }),
        })
      )
    })
  })
})
