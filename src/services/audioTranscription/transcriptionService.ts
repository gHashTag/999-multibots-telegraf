import { execFile } from 'child_process'
import { promisify } from 'util'
import fs from 'fs'
import path from 'path'
import { logger } from '@/utils/logger'

const execFileAsync = promisify(execFile)

interface TranscriptionResult {
  success: boolean
  text?: string
  language?: string
  error?: string
  duration?: number
  segments?: Array<{
    text: string
    start: number
    end: number
    join: boolean
  }>
}

interface TranscriptionOptions {
  language: string
  beam?: number
}

const TINYASR_SAMPLE_RATE = 16000
const TINYASR_CHANNELS = 1
const TINYASR_FORMAT = 'f32le'

/**
 * Convert audio file to TinyASR's required format: mono float32 LE, 16 kHz
 */
export async function convertToTinyASRFormat(
  inputPath: string,
  outputPath: string
): Promise<{ success: boolean; error?: string }> {
  try {
    // Ensure output directory exists
    const outputDir = path.dirname(outputPath)
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true })
    }

    logger.info('[AudioConversion] Converting to TinyASR format', {
      inputPath,
      outputPath,
      targetFormat: `mono ${TINYASR_FORMAT} ${TINYASR_SAMPLE_RATE}Hz`,
    })

    const cmd = 'ffmpeg'
    const args = [
      '-i',
      inputPath,
      '-ar',
      String(TINYASR_SAMPLE_RATE), // sample rate
      '-ac',
      String(TINYASR_CHANNELS), // channels (mono)
      '-sample_fmt',
      TINYASR_FORMAT, // format (float32 LE)
      '-y', // overwrite output
      outputPath,
    ]

    await execFileAsync(cmd, args, {
      maxBuffer: 50 * 1024 * 1024, // 50MB
    })

    if (!fs.existsSync(outputPath)) {
      throw new Error('FFmpeg conversion produced no output file')
    }

    const outputSize = fs.statSync(outputPath).size
    logger.info('[AudioConversion] Conversion successful', {
      outputPath,
      outputSize,
    })

    return { success: true }
  } catch (error: any) {
    logger.error('[AudioConversion] FFmpeg conversion failed', {
      error: error.message,
      inputPath,
      outputPath,
    })

    return {
      success: false,
      error: `FFmpeg conversion failed: ${error.message}`,
    }
  }
}

/**
 * Transcribe audio using TinyASR (optimized for Russian)
 */
export async function transcribeWithTinyASR(
  audioPath: string,
  options: TranscriptionOptions & { modelDir: string }
): Promise<TranscriptionResult> {
  const { modelDir, language, beam = 4 } = options

  // Validate model files
  const modelPath = path.join(modelDir, 'model.tzf')
  const vadPath = path.join(modelDir, 'vad.onnx')

  if (!fs.existsSync(modelPath)) {
    logger.error('[TinyASR] Model file not found', { modelPath })
    return {
      success: false,
      error: `TinyASR model not found: ${modelPath}`,
    }
  }
  if (!fs.existsSync(vadPath)) {
    logger.error('[TinyASR] VAD file not found', { vadPath })
    return {
      success: false,
      error: `TinyASR VAD not found: ${vadPath}`,
    }
  }

  // Locate TinyASR binary
  const binaryPath = path.join(
    process.cwd(),
    'src/services/audioTranscription/bin/tinyasr'
  )

  if (!fs.existsSync(binaryPath)) {
    logger.error('[TinyASR] Binary not found', { binaryPath })
    return {
      success: false,
      error: `TinyASR binary not found: ${binaryPath}`,
    }
  }

  try {
    logger.info('[TinyASR] Starting transcription', {
      audioPath,
      modelDir,
      language,
      beam,
    })

    // Run TinyASR
    const { stdout, stderr } = await execFileAsync(
      binaryPath,
      [modelDir, audioPath, language, String(beam)],
      { maxBuffer: 50 * 1024 * 1024 }
    )

    if (stderr && stderr.trim().length > 0) {
      logger.warn('[TinyASR] stderr output', { stderr: stderr.slice(0, 500) })
    }

    const output = stdout.trim()
    if (!output) {
      logger.error('[TinyASR] Empty output from binary')
      return {
        success: false,
        error: 'Empty transcription output',
      }
    }

    // Parse TinyASR output (JSON array of sentence segments)
    let segments: any[]
    try {
      segments = JSON.parse(output)
    } catch (parseError) {
      logger.error('[TinyASR] Failed to parse JSON output', {
        error:
          parseError instanceof Error ? parseError.message : String(parseError),
        output: output.slice(0, 500),
      })
      return {
        success: false,
        error: 'Failed to parse transcription output',
      }
    }

    // Flatten segments into words and extract full text
    const allWords: Array<{
      text: string
      start: number
      end: number
      join: boolean
    }> = []
    for (const segment of segments) {
      if (Array.isArray(segment)) {
        for (const word of segment) {
          allWords.push({
            text: word.text || '',
            start: word.start ?? 0,
            end: word.end ?? 0,
            join: word.join ?? false,
          })
        }
      }
    }

    // Build full text from words
    const text = allWords
      .map((w, i) => (i === 0 || !allWords[i - 1].join ? ' ' : '') + w.text)
      .join('')
      .trim()

    const duration = allWords.length > 0 ? allWords[allWords.length - 1].end : 0

    logger.info('[TinyASR] Transcription complete', {
      textLength: text.length,
      wordCount: allWords.length,
      language,
      duration,
    })

    return {
      success: true,
      text,
      language,
      duration,
      segments: allWords,
    }
  } catch (error: any) {
    logger.error('[TinyASR] Transcription failed', {
      error: error.message,
      audioPath,
      stderr: error.stderr?.slice(0, 500),
    })

    return {
      success: false,
      error: `TinyASR transcription failed: ${error.message}`,
    }
  }
}

/**
 * Enhanced transcription service with language detection and provider selection
 */
export async function transcribeAudio(
  audioUrlOrPath: string,
  options: TranscriptionOptions & {
    tinyASRModelDir?: string
    preferTinyASR?: string[] // Languages where TinyASR should be preferred
  } = {
    language: 'auto',
    preferTinyASR: ['ru', 'uk', 'be', 'bg', 'sr', 'bs', 'hr', 'mk'],
  }
): Promise<TranscriptionResult> {
  const {
    language = 'auto',
    beam = 4,
    tinyASRModelDir,
    preferTinyASR = ['ru', 'uk', 'be', 'bg', 'sr', 'bs', 'hr', 'mk'],
  } = options

  const tempDir = path.join(process.cwd(), 'temp', 'audio')
  const randomId = Math.random().toString(36).substring(2, 8)
  const originalFile = path.join(
    tempDir,
    `${randomId}_original.${audioUrlOrPath.startsWith('http') ? 'ogg' : 'ogg'}`
  )
  const convertedFile = path.join(tempDir, `${randomId}_converted.raw`)

  try {
    // Ensure temp directory exists
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true })
    }

    // Step 1: Download audio if URL, or copy if local path
    if (audioUrlOrPath.startsWith('http')) {
      logger.info('[AudioTranscription] Downloading audio', { audioUrlOrPath })

      const response = await fetch(audioUrlOrPath)
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }

      const arrayBuffer = await response.arrayBuffer()
      fs.writeFileSync(originalFile, Buffer.from(arrayBuffer))
    } else {
      // Local file
      if (!fs.existsSync(audioUrlOrPath)) {
        throw new Error(`Audio file not found: ${audioUrlOrPath}`)
      }
      fs.copyFileSync(audioUrlOrPath, originalFile)
    }

    logger.info('[AudioTranscription] Audio file prepared', {
      originalFile,
      size: fs.statSync(originalFile).size,
    })

    // Step 2: Check if we should try TinyASR first
    const useTinyASR =
      tinyASRModelDir &&
      (language === 'ru' ||
        (language !== 'auto' && preferTinyASR.includes(language)) ||
        (language === 'auto' && preferTinyASR.length > 0))

    if (useTinyASR) {
      logger.info('[AudioTranscription] Attempting TinyASR transcription', {
        language,
        modelDir: tinyASRModelDir,
      })

      // Convert audio to TinyASR format
      const conversionResult = await convertToTinyASRFormat(
        originalFile,
        convertedFile
      )
      if (!conversionResult.success) {
        logger.warn(
          '[AudioTranscription] TinyASR conversion failed, falling back to Whisper'
        )
        throw new Error(conversionResult.error)
      }

      // Try TinyASR
      const tinyASRResult = await transcribeWithTinyASR(convertedFile, {
        modelDir: tinyASRModelDir,
        language: language === 'auto' ? 'ru' : language,
        beam,
      })

      if (tinyASRResult.success) {
        logger.info('[AudioTranscription] TinyASR transcription successful', {
          textLength: tinyASRResult.text?.length || 0,
          language: tinyASRResult.language,
        })
        return tinyASRResult
      } else {
        logger.warn(
          '[AudioTranscription] TinyASR failed, falling back to Whisper',
          {
            error: tinyASRResult.error,
          }
        )
      }
    }

    // Step 3: Fallback to Whisper
    logger.info('[AudioTranscription] Falling back to Whisper transcription')

    // Import existing Whisper transcription
    const { transcribeAudioFile } = await import('../audioTranscription')
    const whisperResult = await transcribeAudioFile(originalFile)

    return whisperResult
  } catch (error: any) {
    logger.error('[AudioTranscription] Transcription failed', {
      error: error.message,
      audioUrlOrPath,
      language,
    })

    return {
      success: false,
      error: `Transcription failed: ${error.message}`,
    }
  } finally {
    // Cleanup
    try {
      if (fs.existsSync(originalFile)) fs.unlinkSync(originalFile)
      if (fs.existsSync(convertedFile)) fs.unlinkSync(convertedFile)
    } catch (cleanupError) {
      logger.warn('[AudioTranscription] Cleanup error', { error: cleanupError })
    }
  }
}

/**
 * Quick wrapper for Russian audio transcription
 */
export async function transcribeRussianAudio(
  audioUrlOrPath: string
): Promise<TranscriptionResult> {
  return transcribeAudio(audioUrlOrPath, {
    language: 'ru',
    tinyASRModelDir: path.join(
      process.cwd(),
      'src/services/audioTranscription/tinyasr_models'
    ),
    preferTinyASR: ['ru', 'uk', 'be'],
  })
}
