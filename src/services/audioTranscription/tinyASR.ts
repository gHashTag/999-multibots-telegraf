import { execFile } from 'child_process'
import { promisify } from 'util'
import fs from 'fs'
import path from 'path'
import { logger } from '@/utils/logger'

const execFileAsync = promisify(execFile)

interface TinyASRTranscriptionResult {
  success: boolean
  text?: string
  language?: string
  error?: string
  segments?: Array<{
    text: string
    start: number
    end: number
    join: boolean
  }>
}

interface TinyASROptions {
  modelDir: string
  language: string
  beam?: number
}

/**
 * Transcribes audio using the TinyASR native binary.
 *
 * Expects the audio file to already be in TinyASR's required format:
 * mono float32 little-endian, 16 kHz sample rate.
 *
 * The caller is responsible for converting the audio (e.g., via ffmpeg)
 * before calling this function.
 *
 * @param audioFilePath - Path to the audio file (mono f32 LE, 16 kHz)
 * @param options - TinyASR options (model directory, language code, beam width)
 * @returns Transcription result
 */
export async function transcribeWithTinyASR(
  audioFilePath: string,
  options: TinyASROptions
): Promise<TinyASRTranscriptionResult> {
  const { modelDir, language, beam = 4 } = options

  // Validate the audio file exists
  if (!fs.existsSync(audioFilePath)) {
    logger.error('[TinyASR] Audio file not found', { audioFilePath })
    return {
      success: false,
      error: 'Audio file not found',
    }
  }

  // Validate model files exist
  const modelPath = path.join(modelDir, 'model.tzf')
  const vadPath = path.join(modelDir, 'vad.onnx')
  if (!fs.existsSync(modelPath)) {
    logger.error('[TinyASR] Model file not found', { modelPath })
    return {
      success: false,
      error: 'TinyASR model file not found',
    }
  }
  if (!fs.existsSync(vadPath)) {
    logger.error('[TinyASR] VAD file not found', { vadPath })
    return {
      success: false,
      error: 'TinyASR VAD file not found',
    }
  }

  // Locate the tinyasr binary
  const binaryPath = path.join(
    process.cwd(),
    'src/services/audioTranscription/bin/tinyasr'
  )
  if (!fs.existsSync(binaryPath)) {
    logger.error('[TinyASR] Binary not found', { binaryPath })
    return {
      success: false,
      error: 'TinyASR binary not found',
    }
  }

  try {
    logger.info('[TinyASR] Starting transcription', {
      audioFilePath,
      modelDir,
      language,
      beam,
    })

    const { stdout, stderr } = await execFileAsync(
      binaryPath,
      [modelDir, audioFilePath, language, String(beam)],
      { maxBuffer: 50 * 1024 * 1024 } // 50 MB buffer for long transcriptions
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

    let parsed: unknown
    try {
      parsed = JSON.parse(output)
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

    const segments = Array.isArray(parsed) ? parsed : []

    // Flatten all words into a single text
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

    const text = allWords
      .map((w, i) => (i === 0 || !allWords[i - 1].join ? ' ' : '') + w.text)
      .join('')
      .trim()

    logger.info('[TinyASR] Transcription complete', {
      textLength: text.length,
      wordCount: allWords.length,
      language,
    })

    return {
      success: true,
      text,
      language,
      segments: allWords,
    }
  } catch (error: any) {
    logger.error('[TinyASR] Transcription failed', {
      error: error.message,
      audioFilePath,
      stderr: error.stderr?.slice(0, 500),
    })

    return {
      success: false,
      error: error.message || 'TinyASR transcription failed',
    }
  }
}
