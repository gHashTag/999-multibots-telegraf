import { describe, expect, it } from 'vitest'

import { KIE_WEB_MODELS, kieServerModelId } from './kieProvider'

describe('Kie web provider catalogue', () => {
  it('offers one reviewed model for every paid media stage', () => {
    /*
     * IMAGE IS THE FRESH+TOP RANK, AND THE REGISTRY IS THE SOURCE OF TRUTH.
     *
     * The utility models (topaz, recraft, qwen, ideogram, imagen, kling v2-1-pro)
     * are tools, not the top generation rank, so they are not offered here.
     */
    expect(KIE_WEB_MODELS.image.map(model => model.id)).toEqual([
      'kie/seedream/5-pro-text-to-image',
      'kie/seedream/5-pro-image-to-image',
      'kie/gpt-image-2-5-flare-image-to-image',
      'kie/google/nano-banana',
      'kie/google/nano-banana-edit',
      'kie/grok-imagine/text-to-image',
      'kie/grok-imagine/image-to-image',
      'kie/seedream/5-lite-text-to-image',
    ])
    /*
     * VIDEO IS REGISTRY-BACKED AND NOTHING ELSE.
     *
     * Grok Imagine moved INTO the list: render's registry measures it live
     * (kie-models.ts, `grok-imagine/text-to-video`), so the web offers what
     * the server can serve. What used to stand here instead was `veo3`: a name
     * the provider does not know at all (its KIE_DEAD_NAMES), offered for a
     * long time and refused after every press.
     */
    expect(KIE_WEB_MODELS.video.map(model => model.id)).toEqual([
      'kie/hailuo/02-text-to-video-pro',
      'kie/bytedance/seedance-2',
      'kie/bytedance/seedance-2-fast',
      'kie/kling/v3-turbo-text-to-video',
      'kie/grok-imagine/text-to-video',
    ])
    expect(KIE_WEB_MODELS.audio.map(model => model.id)).toEqual([
      'kie/elevenlabs/text-to-speech-multilingual-v2',
    ])
    // Была `kie/veed/fabric-1` — модель, которую сервер НЕ ДОПУСКАЕТ: у неё
    // нет себестоимости в прайсе KieAI, а допуск отсеивает такие целиком.
    // Липсинк из веба поэтому не работал ни разу: списание проходило, следом
    // летело «Kie.ai model is not enabled for lipsync», возврат и 500.
    // Since 2026-09-26 the web offers Kling AI Avatar: the owner's default,
    // priced in kie-prices.generated.ts and the server's own
    // LIPSYNC_DEFAULT_MODEL (render/src/agent/lipsync-voice.ts).
    expect(KIE_WEB_MODELS.lipsync.map(model => model.id)).toEqual([
      'kie/kling/ai-avatar-standard',
    ])
    expect(KIE_WEB_MODELS.lipsync.map(model => model.id)).not.toContain(
      'kie/veed/fabric-1'
    )
  })

  it('strips only the explicit provider namespace', () => {
    expect(kieServerModelId('kie/google/nano-banana')).toBe(
      'google/nano-banana'
    )
    expect(kieServerModelId('fal-ai/flux/dev')).toBeNull()
    expect(kieServerModelId('kie/')).toBeNull()
  })
})
