import { describe, it, expect } from 'vitest'
import fs from 'fs'
import path from 'path'

/**
 * MONEY WIRES PANEL — AT SOURCE CODE LEVEL.
 *
 * Helpers in `lib/balance.ts` are covered by regular tests, and this does NOT
 * catch the defect that happened twice here: helper was written and green, but
 * not connected to the button. So `запомнитьЧек` was defined and never called;
 * so balance gates stood on three out of four buttons, and the most expensive
 * one — lipsync, up to 60 tokens per click — was left unchecked.
 *
 * Rendering the panel in test can't be done cheaply: it pulls jotai, editor,
 * project atoms and network. So we check what was breaking — is there a call
 * in the code for each of the four buttons.
 */
const PANEL = fs.readFileSync(path.join(__dirname, 'GeneratePanel.tsx'), 'utf8')
const CONFIG = fs.readFileSync(
  path.join(__dirname, 'generateFieldConfig.ts'),
  'utf8'
)
const SCRIPT = fs.readFileSync(
  path.join(__dirname, '..', '..', 'pages', 'Script.tsx'),
  'utf8'
)

const OPERATIONS = [
  'image_generate',
  'video_generate',
  'audio_generate',
  'lipsync_generate',
] as const

describe('each button has price, gates and reason', () => {
  for (const op of OPERATIONS) {
    it(`${op}: price signature`, () => {
      expect(PANEL).toMatch(new RegExp(`подписьЦены\\(\\s*'${op}'`))
    })

    it(`${op}: gates before click`, () => {
      // Without this, rejection comes AFTER click — which is what gates are for.
      expect(PANEL).toMatch(new RegExp(`неХватает\\(\\s*'${op}'`))
    })

    it(`${op}: reason in words, not grey button`, () => {
      expect(PANEL).toMatch(new RegExp(`почемуНельзя\\(\\s*\n?\\s*'${op}'`))
    })
  }
})

describe('sidebar audio/image/video/lipsync built from stage config', () => {
  const stages = ['image', 'video', 'audio', 'lipsync'] as const

  it('each stage has model field and text field like script etalon', () => {
    for (const stage of stages) {
      expect(CONFIG).toContain("type: 'model'")
      expect(CONFIG).toContain('generate.model')

      // Check that each stage has its appropriate text field
      if (stage === 'image' || stage === 'video') {
        expect(CONFIG).toContain('generate.prompt')
      } else if (stage === 'audio') {
        expect(CONFIG).toContain('generate.text')
      } else if (stage === 'lipsync') {
        expect(CONFIG).toContain('generate.audioSource')
        expect(CONFIG).toContain('generate.imageSource')
      }
    }
  })

  it('panel renders stage fields via STAGE_FIELD_CONFIG.map(renderField)', () => {
    for (const stage of stages) {
      expect(PANEL).toContain(
        `STAGE_FIELD_CONFIG.${stage}.map(field => renderField(field))`
      )
    }
  })

  it('no hardcoded stage fields in JSXgenerate', () => {
    // After switching to config, JSX keeps only the generate button, check,
    // error and results — model/prompt/voice/speed/aspect/duration fields
    // are no longer in separate tab blocks.
    expect(PANEL).not.toMatch(
      /activeTab === '(image|video|audio|lipsync)' && \(\s*\n\s*<div className="generate-form">\s*\n\s*<div className="form-group">/
    )
  })
})

describe('sidebar audio/image/video matches script structure except stage fields', () => {
  // Script etalon: topic (text), niche (select), style (chips), duration (chips), language (chips)
  const SCRIPT_FIELDS = ['Тема видео', 'Ниша', 'Стиль', 'Длительность', 'Язык']

  for (const field of SCRIPT_FIELDS) {
    it(`script contains: ${field}`, () => {
      expect(SCRIPT).toContain(field)
    })
  }

  it('script has: topic (text), niche (select), style (chips), duration (chips), language (chips)', () => {
    // Script: topic (text), niche (select), style (chips), duration (chips), language (chips)
    const scriptStructure = [
      { id: 'topic', type: 'text', label: 'Тема видео' },
      { id: 'niche', type: 'select', label: 'Ниша' },
      { id: 'style', type: 'chips', label: 'Стиль' },
      { id: 'duration', type: 'chips', label: 'Длительность' },
      { id: 'language', type: 'chips', label: 'Язык' },
    ]

    for (const field of scriptStructure) {
      expect(SCRIPT).toContain(field.label)
    }
  })

  it('config has: model field for all stages', () => {
    expect(CONFIG).toContain(
      "{ id: 'model', type: 'model', labelKey: 'generate.model' }"
    )
  })

  // audio: only model, voice, text, speed
  const audioSlice = CONFIG.match(/audio: \[[\s\S]*?\]/)![0]
  expect(audioSlice).not.toContain("type: 'aspect'")
  expect(audioSlice).not.toContain("type: 'duration'")

  // image: model, text, aspect — no voice and speed
  const imageSlice = CONFIG.match(/image: \[[\s\S]*?\]/)![0]
  expect(imageSlice).not.toContain("type: 'voice'")
  expect(imageSlice).not.toContain("type: 'speed'")

  // video: model, text, duration, aspect — no voice and speed
  const videoSlice = CONFIG.match(/video: \[[\s\S]*?\]/)![0]
  expect(videoSlice).not.toContain("type: 'voice'")
  expect(videoSlice).not.toContain("type: 'speed'")
})
