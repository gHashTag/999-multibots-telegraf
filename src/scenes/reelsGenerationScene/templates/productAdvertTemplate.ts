/**
 * 🎬 PRODUCT ADVERTISING TEMPLATE
 * Генерирует рекламу продукта с одной моделью в 6 разных ракурсах
 */

export interface ReelsSubScene {
  id: string
  duration: number
  cameraAngle: string
  cinematicMovement: string
  frameComposition: string
  prompt_ru: string
  prompt_en: string
  lighting: string
  mood: string
  transition?: string
}

export interface ReelsScene {
  id: string
  title_ru: string
  title_en: string
  description_ru: string
  description_en: string
  duration: number
  subScenes: ReelsSubScene[]
}

/**
 * 🎬 Генерирует простой промпт для рекламы продукта
 * ВАЖНО: Каждый кадр = одна девушка в одном ракурсе
 */
export const generateProductAdvertPrompt = ({
  frameNumber = 1,
  totalFrames = 6,
  productName = 'luxury cream',
  additional_prompt = '',
}: {
  frameNumber?: number
  totalFrames?: number
  productName?: string
  additional_prompt?: string
}): string => {
  let promptRu = ''
  let promptEn = ''

  // 🎯 ПРОСТЫЕ ПРОМПТЫ - ОДНА ДЕВУШКА В РАЗНЫХ РАКУРСАХ
  switch (frameNumber) {
    case 1:
      promptRu = `Красивая девушка наносит тональный крем кистью, средний план`
      promptEn = `Beautiful woman applying foundation with makeup brush, medium shot`
      break
    case 2:
      promptRu = `Та же девушка наносит тени для век с точностью, крупный план`
      promptEn = `Same woman applying eyeshadow with precision, close-up shot`
      break
    case 3:
      promptRu = `Та же девушка смотрит в зеркало, вид через плечо`
      promptEn = `Same woman looking in mirror, over-shoulder shot`
      break
    case 4:
      promptRu = `Та же девушка нежно касается лица, профиль`
      promptEn = `Same woman touching her face gently, profile shot`
      break
    case 5:
      promptRu = `Та же девушка грациозно поворачивается, три четверти`
      promptEn = `Same woman turning gracefully, three-quarter view shot`
      break
    case 6:
    default:
      promptRu = `Та же девушка с идеальным макияжем, бьюти крупный план`
      promptEn = `Same woman's face with perfect makeup, beauty close-up shot`
      break
  }

  // 🎨 Финальный промпт для API (только английский)
  const finalPrompt = `${promptEn}, professional makeup photography, studio lighting, luxury cosmetics, 4K quality`

  // 📝 ЛОГИРОВАНИЕ ПРОМПТА ДЛЯ ПРОВЕРКИ
  console.log(`
🎬 КАДР ${frameNumber}/${totalFrames} - ПРОМПТ СОГЛАСОВАНИЕ:

📝 РУССКИЙ: ${promptRu}
📝 ENGLISH: ${promptEn}

🎨 ФИНАЛЬНЫЙ ПРОМПТ ДЛЯ API: ${finalPrompt}

⚠️  ВАЖНО: Один кадр = одна девушка в одном ракурсе!
⚠️  БЕЗ "Multiple shots" - БЕЗ коллажей!
  `)

  return finalPrompt
}

/**
 * 🎥 Получает количество кадров для продуктовой рекламы
 */
export function getProductAdvertFrameCount(): number {
  return 6
}

/**
 * ⏱️ Получает общую длительность продуктовой рекламы
 */
export function getProductAdvertDuration(): number {
  return 30 // 30 секунд
}
