export interface KieWebModel {
  id: string
  name: string
  description: string
}

/** Small reviewed surface; the server still validates every id and payload. */
export const KIE_WEB_MODELS: Record<
  'image' | 'video' | 'audio' | 'lipsync',
  readonly KieWebModel[]
> = {
  /*
   * ONLY FRESH TOPS, AND ONLY FROM THE REGISTRY.
   *
   * The registry (render, src/agent/kie-models.ts) is the source of truth: it
   * was measured, not remembered, and every name here lives in it as `live`.
   * Tools (topaz, recraft, qwen, ideogram, imagen, kling v2-1-pro) are out of
   * this list: they are not generation tops but utilities - their place is not
   * in the 'best model' picker but in separate operations.
   *
   * The photo-edit models are marked 'Img2img' (four of eight): the photo goes
   * out to them only when Generate is pressed (GeneratePanel.tsx).
   */
  image: [
    {
      id: 'kie/seedream/5-pro-text-to-image',
      name: 'Kie · Seedream 5 Pro',
      description: 'Качественная текстовая генерация',
    },
    {
      id: 'kie/seedream/5-pro-image-to-image',
      name: 'Kie · Seedream 5 Pro (правка фото)',
      description: 'Img2img: правка по фото',
    },
    {
      id: 'kie/gpt-image-2-5-flare-image-to-image',
      name: 'Kie · GPT Image 2.5 (правка фото)',
      description: 'Img2img: правка по фото',
    },
    {
      id: 'kie/google/nano-banana',
      name: 'Kie · nano-banana',
      description: 'Быстрая базовая генерация',
    },
    {
      id: 'kie/google/nano-banana-edit',
      name: 'Kie · nano-banana (правка фото)',
      description: 'Img2img: меняет присланное фото',
    },
    {
      id: 'kie/grok-imagine/text-to-image',
      name: 'Kie · Grok Imagine',
      description: 'Изображение из текста',
    },
    {
      id: 'kie/grok-imagine/image-to-image',
      name: 'Kie · Grok Imagine (правка фото)',
      description: 'Img2img: правка по фото',
    },
    {
      id: 'kie/seedream/5-lite-text-to-image',
      name: 'Kie · Seedream 5 Lite',
      description: 'Лёгкая текстовая генерация',
    },
  ],
  /*
   * VIDEO - FROM THE REGISTRY ONLY, WITHOUT THE DEAD NAMES.
   *
   * `veo3-fast` and `veo3-quality` used to sit here: the Kie registry keeps
   * both in KIE_DEAD_NAMES - the provider never knew them, 'veo3' appears in it
   * not once. The choice looked working and answered a refusal after the
   * press: a promise the server cannot keep.
   *
   * What remains is the registry's live models: `kie/hailuo/02-text-to-video-pro`
   * (its charge is fixed by the model itself: 6s, 1080p),
   * `kie/bytedance/seedance-2` and `-fast`, `kie/kling/v3-turbo-text-to-video`,
   * `kie/grok-imagine/text-to-video`.
   */
  video: [
    {
      id: 'kie/hailuo/02-text-to-video-pro',
      name: 'Kie · Hailuo 02 Pro',
      description: 'Текст в видео, 1080p',
    },
    {
      id: 'kie/bytedance/seedance-2',
      name: 'Kie · Seedance 2',
      description: 'Качественное видео',
    },
    {
      id: 'kie/bytedance/seedance-2-fast',
      name: 'Kie · Seedance 2 Fast',
      description: 'Быстрое видео',
    },
    {
      id: 'kie/kling/v3-turbo-text-to-video',
      name: 'Kie · Kling v3 Turbo',
      description: 'Турбо-генерация',
    },
    {
      id: 'kie/grok-imagine/text-to-video',
      name: 'Kie · Grok Imagine',
      description: 'Видео из текста',
    },
  ],
  /*
   * ONE VOICE MODEL - AND IT IS KIE'S, NOT OUR OWN ELEVENLABS KEY.
   *
   * `kie/elevenlabs/text-to-speech-multilingual-v2` - the voices KieAI hands
   * out from its own model's list (packages/vibee-atoms, KIE_TTS_VOICES).
   * Our own 'ElevenLabs - Direct' entry is gone: we hold no key (the variable
   * holds an identifier, not a key), and the choice led to a refusal.
   */
  audio: [
    {
      id: 'kie/elevenlabs/text-to-speech-multilingual-v2',
      name: 'Kie · Multilingual Voice',
      description: 'Запасной TTS через Kie.ai',
    },
  ],
  /**
   * ЛИПСИНК В ВЕБЕ НЕ РАБОТАЛ ВООБЩЕ — И НЕ ИЗ-ЗА ПРОВАЙДЕРА.
   *
   * Здесь стоял `kie/veed/fabric-1`, единственная модель вкладки. Сервер её
   * НЕ ДОПУСКАЕТ: допуск отсеивает всё, чему KieAI не назвал себестоимость
   * (`priceForKieModel(id) == null`, kie-web-provider.ts), а семейство veed в
   * прайсе отсутствует целиком — проверено перебором всех 467 строк.
   *
   * Что происходило на каждом нажатии: маршрут мерил длину звука, заводил
   * задачу, СПИСЫВАЛ деньги — и `reviewedKieModel` бросал «Kie.ai model is
   * not enabled for lipsync». Дальше возврат и 500 с этой же строкой на
   * экране. Деньги возвращались, работа не делалась ни разу, а человек читал
   * фразу, из которой не следует ни одного действия.
   *
   * Откуда взялось: 02.09 модель попала сюда, 04.09 серверная сторона ушла на
   * InfiniTalk и вместе с ней уехала себестоимость операции (0.09 → 0.015,
   * коммит 6d0cd04c6). Тот коммит прямо пишет, что источник цены обязан
   * совпадать с моделью из этого файла, — и этот файл не тронул.
   *
   * InfiniTalk и есть та модель, на которую сервер молча подменял выбор
   * (`KIE_LIPSYNC[0]`), и та, под которую посчитана цена: $0.015 за секунду,
   * 6 токенов. Цена для человека не меняется — меняется то, что вкладка
   * начинает работать.
   */
  // Kling AI Avatar since 2026-09-26: the owner's pick for quality and
  // price, the server's default, and the model the operation is priced by.
  lipsync: [
    {
      id: 'kie/kling/ai-avatar-standard',
      name: 'Kie · Kling AI Avatar',
      description: 'Говорящий портрет по фото и голосу',
    },
  ],
}

export function kieServerModelId(id: string): string | null {
  if (!id.startsWith('kie/')) return null
  const model = id.slice(4).trim()
  return model.length > 0 ? model : null
}
