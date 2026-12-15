import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import {
  buildPreviewCaption,
  PREVIEW_PROCEED_MARK,
} from '@/scenes/lipSyncWizard/ai-reels-preview-core'

describe('watermarked preview before payment (#4189)', () => {
  it('RU caption names the photo and quotes both intro texts', () => {
    const caption = buildPreviewCaption({
      isRu: true,
      introText1: 'Первый заголовок',
      introText2: 'Второй заголовок',
    })
    expect(caption).toContain('Превью')
    expect(caption).toContain('«Первый заголовок»')
    expect(caption).toContain('«Второй заголовок»')
  })

  it('EN caption for the EN branch', () => {
    const caption = buildPreviewCaption({
      isRu: false,
      introText1: 'First title',
    })
    expect(caption).toContain('Preview')
    expect(caption).toContain('«First title»')
  })

  it('long intro texts are clipped in the caption, not dropped', () => {
    const long = 'x'.repeat(200)
    const caption = buildPreviewCaption({ isRu: true, introText1: long })
    expect(caption).toContain('…')
    expect(caption.length).toBeLessThan(600)
  })

  it('empty intro texts still produce a valid caption', () => {
    const caption = buildPreviewCaption({ isRu: true })
    expect(caption).toContain('Превью')
  })

  it('ratchet: both wizards show the preview BEFORE the price/charge', () => {
    for (const file of [
      'src/scenes/lipSyncWizard/ai-reels-render-wizard.ts',
      'src/scenes/lipSyncWizard/hedra-render-wizard.ts',
    ]) {
      const src = readFileSync(file, 'utf8')
      expect(src).toContain('#4189 preview before payment')
      expect(src).toContain('buildPreviewCaption')
      const previewAt = src.indexOf('#4189 preview before payment')
      const chargeAt =
        file.includes('hedra') === true
          ? src.indexOf('calculateAIReelsPrice({')
          : src.indexOf('PaymentType.MONEY_OUTCOME')
      expect(chargeAt).toBeGreaterThan(0)
      expect(previewAt).toBeLessThan(chargeAt)
    }
  })

  it('ratchet: the preview is best-effort and never a gate', () => {
    const src = readFileSync(
      'src/scenes/lipSyncWizard/ai-reels-render-wizard.ts',
      'utf8'
    )
    expect(src).toContain('preview failed, charge continues')
    expect(PREVIEW_PROCEED_MARK).toBe('ai_reels_preview_shown')
  })
})
