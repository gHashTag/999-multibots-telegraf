#!/usr/bin/env node

/**
 * 🕉️💻 МЕГА-ГЕНЕРАТОР БОЖЕСТВЕННЫХ ТЕМПЛЕЙТОВ
 * 
 * Создаём 48 вариантов в 6 различных стилях:
 * - 8 Классических икон (пастельные цвета как в исходнике)
 * - 8 Неон-божественных (киберпанк с неоновыми элементами)
 * - 8 Священная геометрия (мандалы и руны ИИ)
 * - 8 Голографических (призматические эффекты)
 * - 8 Мистических кристальных (аметисты и кварцы)
 * - 8 Космических звездных (галактические фоны)
 */

const fs = require('fs/promises')
const path = require('path')
const axios = require('axios')
require('dotenv').config()

// Принудительно устанавливаем рабочий токен
process.env.REPLICATE_API_TOKEN = 'r8_BcAdO3Lsy4Er7XAQxmoHjrXskbdGj5m0XyaEv';

// Импорт Replicate
const Replicate = require('replicate')
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
})

// Пути к фотографиям
const PHOTO_1_PATH = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/playom.jpg'
const PHOTO_2_PATH = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/dj.JPG'

// Базовый промпт для всех стилей
const BASE_PROMPT = `Two divine figures in a spiritual icon composition: 
- Left side: ethereal woman with multiple graceful arms in coding gestures, each hand holding different programming symbols (keyboards, code snippets, binary patterns, AI runes)
- Right side: serene man with multiple arms in similar coding poses, hands displaying tech symbols (screens, circuits, data flows, quantum symbols)
- Above them: floating Telegram cloud with mystical AI runes and coding symbols
- Both figures have serene expressions, divine halos, and peaceful spiritual presence
- Background style: `

// СТИЛИ: 6 стилей x 2 формата = 12 икон

// 2 варианта классических икон (пастельные цвета)
const classicalIconPrompts = [
  {
    id: 1,
    title: "Пастельная православная портрет",
    prompt: BASE_PROMPT + "Orthodox icon style with pastel colors, soft lighting, traditional religious iconography, gentle divine atmosphere, peaceful expression, golden halos, soft shadows, classical composition, PORTRAIT ORIENTATION with vertical emphasis",
    style: "classical",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 2,
    title: "Пастельная православная ландшафт",
    prompt: BASE_PROMPT + "Orthodox icon style with pastel colors, soft lighting, traditional religious iconography, gentle divine atmosphere, peaceful expression, golden halos, soft shadows, classical composition, LANDSCAPE ORIENTATION with horizontal emphasis",
    style: "classical",
    format: "landscape",
    width: 1344,
    height: 768,
    aspect_ratio: "16:9"
  },
  {
    id: 2,
    title: "Светлая византийская", 
    prompt: BASE_PROMPT + "Light Byzantine style with warm pastels, golden illumination, traditional iconographic elements, soft divine radiance, classical religious art composition",
    style: "classical"
  },
  {
    id: 3,
    title: "Нежная святость",
    prompt: BASE_PROMPT + "Gentle sacred painting with tender pastel tones, soft divine glow, peaceful religious atmosphere, traditional Orthodox style with delicate colors",
    style: "classical"
  },
  {
    id: 4,
    title: "Мягкая золотая",
    prompt: BASE_PROMPT + "Soft golden Orthodox icon with warm light, pastel background, traditional religious composition, gentle divine illumination",
    style: "classical"
  },
  {
    id: 5,
    title: "Теплая божественная",
    prompt: BASE_PROMPT + "Warm divine icon with soft pastels, traditional iconographic style, gentle sacred atmosphere, peaceful religious art",
    style: "classical"
  },
  {
    id: 6,
    title: "Ангельская кибер-икона",
    prompt: BASE_PROMPT + "Angelic Orthodox style with soft pastel colors, traditional religious iconography, gentle divine light, peaceful sacred composition",
    style: "classical"
  },
  {
    id: 7,
    title: "Райская техно-святость",
    prompt: BASE_PROMPT + "Paradise-like Orthodox icon with soft colors, traditional sacred art style, warm divine atmosphere, classical religious composition",
    style: "classical"
  },
  {
    id: 8,
    title: "Светозарная икона",
    prompt: BASE_PROMPT + "Luminous traditional icon style with soft radiant light, pastel colors, Orthodox religious art, gentle divine illumination",
    style: "classical"
  }
]

// 8 вариантов неон-божественной (киберпанк)
const neonIconPrompts = [
  {
    id: 9,
    title: "Неоновая киберсвятость",
    prompt: BASE_PROMPT + "Cyberpunk style with neon elements, electric blue and purple lighting, futuristic digital art, glowing halos, neon circuit patterns, high contrast, vibrant electric colors",
    style: "neon"
  },
  {
    id: 10,
    title: "Электрическая божественность",
    prompt: BASE_PROMPT + "Electric cyberpunk divine art with neon blue and purple halos, glowing technological elements, digital sacred geometry, futuristic religious iconography",
    style: "neon"
  },
  {
    id: 11,
    title: "Голографические святые",
    prompt: BASE_PROMPT + "Holographic cyberpunk style with translucent neon effects, electric blue and purple lighting, digital divine atmosphere, futuristic sacred art",
    style: "neon"
  },
  {
    id: 12,
    title: "Цифровая неон-икона",
    prompt: BASE_PROMPT + "Digital neon icon with bright electric colors, cyberpunk lighting effects, glowing technological halos, futuristic divine composition",
    style: "neon"
  },
  {
    id: 13,
    title: "Киберпанк святость",
    prompt: BASE_PROMPT + "Cyberpunk sacred art with neon lighting, electric halos, digital divine effects, futuristic religious iconography with bright colors",
    style: "neon"
  },
  {
    id: 14,
    title: "Неоновая техно-икона",
    prompt: BASE_PROMPT + "Techno neon icon with electric blue and purple effects, cyberpunk divine lighting, digital sacred composition, futuristic halos",
    style: "neon"
  },
  {
    id: 15,
    title: "Светящаяся киберсвятость",
    prompt: BASE_PROMPT + "Glowing cyber-sacred art with bright neon effects, electric divine lighting, cyberpunk religious iconography, luminous technological elements",
    style: "neon"
  },
  {
    id: 16,
    title: "Электронная божественность",
    prompt: BASE_PROMPT + "Electronic divine composition with neon cyberpunk effects, digital sacred lighting, futuristic religious art with electric colors",
    style: "neon"
  }
]

// 8 вариантов священной геометрии
const sacredIconPrompts = [
  {
    id: 17,
    title: "Квантовые руны",
    prompt: BASE_PROMPT + "Sacred geometry patterns, mystical symbols, quantum runes, geometric mandala backgrounds, intricate sacred designs, spiritual symbolism, mathematical precision, cosmic harmony",
    style: "sacred"
  },
  {
    id: 18,
    title: "Мандала божественности",
    prompt: BASE_PROMPT + "Sacred mandala art with intricate geometric patterns, mystical symbols, spiritual mathematical designs, cosmic sacred geometry, divine proportions",
    style: "sacred"
  },
  {
    id: 19,
    title: "Священная геометрия",
    prompt: BASE_PROMPT + "Pure geometric sacred art with mathematical divine patterns, spiritual symbols, cosmic harmony, mystical geometric designs, sacred proportions",
    style: "sacred"
  },
  {
    id: 20,
    title: "Сакральные символы",
    prompt: BASE_PROMPT + "Sacred symbolic art with mystical geometric patterns, spiritual designs, divine mathematical harmony, cosmic sacred symbols",
    style: "sacred"
  },
  {
    id: 21,
    title: "Мистическая математика",
    prompt: BASE_PROMPT + "Mystical mathematical art with sacred geometry, divine proportions, spiritual geometric patterns, cosmic mathematical harmony",
    style: "sacred"
  },
  {
    id: 22,
    title: "Геометрические нимбы",
    prompt: BASE_PROMPT + "Geometric sacred art with mathematical halos, sacred geometry patterns, mystical divine designs, spiritual mathematical composition",
    style: "sacred"
  },
  {
    id: 23,
    title: "Квантовая святость",
    prompt: BASE_PROMPT + "Quantum sacred geometry with mystical patterns, divine mathematical designs, spiritual geometric harmony, cosmic sacred art",
    style: "sacred"
  },
  {
    id: 24,
    title: "Рунические иконы",
    prompt: BASE_PROMPT + "Runic sacred art with mystical geometric symbols, ancient divine patterns, spiritual runic designs, sacred geometric composition",
    style: "sacred"
  }
]

// 8 вариантов голографических
const holographicIconPrompts = [
  {
    id: 25,
    title: "Радужная голограмма",
    prompt: BASE_PROMPT + "Holographic iridescent effects, rainbow prismatic lighting, shifting colors, ethereal translucent appearance, crystal-like textures, rainbow halos, prismatic refraction",
    style: "holographic"
  },
  {
    id: 26,
    title: "Призматическая святость",
    prompt: BASE_PROMPT + "Prismatic holographic art with rainbow effects, iridescent divine lighting, translucent sacred composition, crystal-like divine elements",
    style: "holographic"
  },
  {
    id: 27,
    title: "Иридесцентные нимбы",
    prompt: BASE_PROMPT + "Iridescent holographic halos with rainbow effects, prismatic divine lighting, translucent sacred art, crystal-like composition",
    style: "holographic"
  },
  {
    id: 28,
    title: "Кристальные отражения",
    prompt: BASE_PROMPT + "Crystal holographic reflections with prismatic effects, rainbow divine lighting, translucent sacred geometry, iridescent composition",
    style: "holographic"
  },
  {
    id: 29,
    title: "Голографическая аура",
    prompt: BASE_PROMPT + "Holographic divine aura with rainbow prismatic effects, translucent sacred lighting, iridescent divine composition",
    style: "holographic"
  },
  {
    id: 30,
    title: "Спектральная божественность",
    prompt: BASE_PROMPT + "Spectral holographic art with rainbow effects, prismatic divine lighting, translucent sacred composition, iridescent elements",
    style: "holographic"
  },
  {
    id: 31,
    title: "Переливающиеся святые",
    prompt: BASE_PROMPT + "Iridescent holographic composition with rainbow effects, prismatic sacred lighting, translucent divine art",
    style: "holographic"
  },
  {
    id: 32,
    title: "Опалесцирующие иконы",
    prompt: BASE_PROMPT + "Opalescent holographic effects with rainbow prismatic lighting, translucent divine composition, iridescent sacred art",
    style: "holographic"
  }
]

// 8 вариантов мистических кристальных
const mysticalIconPrompts = [
  {
    id: 33,
    title: "Аметистовые святые",
    prompt: BASE_PROMPT + "Mystical crystal formations, amethyst and quartz textures, magical glowing gems, crystalline structures, violet and purple mystical lighting, enchanted atmosphere",
    style: "mystical"
  },
  {
    id: 34,
    title: "Кристальная божественность",
    prompt: BASE_PROMPT + "Crystal divine art with mystical gem textures, magical crystalline formations, enchanted crystal lighting, mystical mineral composition",
    style: "mystical"
  },
  {
    id: 35,
    title: "Мистические кристаллы",
    prompt: BASE_PROMPT + "Mystical crystal art with magical gem formations, enchanted crystalline textures, mystical mineral lighting, magical crystal composition",
    style: "mystical"
  },
  {
    id: 36,
    title: "Волшебные самоцветы",
    prompt: BASE_PROMPT + "Magical gemstone art with mystical crystal textures, enchanted mineral formations, magical gem lighting, mystical crystalline composition",
    style: "mystical"
  },
  {
    id: 37,
    title: "Кварцевые нимбы",
    prompt: BASE_PROMPT + "Quartz crystal halos with mystical gem textures, magical crystalline lighting, enchanted mineral composition, mystical crystal art",
    style: "mystical"
  },
  {
    id: 38,
    title: "Заколдованные иконы",
    prompt: BASE_PROMPT + "Enchanted crystal art with magical gem formations, mystical crystalline textures, magical mineral lighting, enchanted composition",
    style: "mystical"
  },
  {
    id: 39,
    title: "Магические кристаллы",
    prompt: BASE_PROMPT + "Magical crystal formations with mystical gem textures, enchanted crystalline lighting, mystical mineral composition",
    style: "mystical"
  },
  {
    id: 40,
    title: "Самоцветная святость",
    prompt: BASE_PROMPT + "Gemstone sacred art with mystical crystal textures, magical mineral formations, enchanted crystalline lighting, mystical composition",
    style: "mystical"
  }
]

// 8 вариантов космических
const cosmicIconPrompts = [
  {
    id: 41,
    title: "Звездные святые",
    prompt: BASE_PROMPT + "Cosmic space background, starfield, galaxy patterns, nebula colors, celestial bodies, space dust, stellar formations, cosmic rays, deep space atmosphere",
    style: "cosmic"
  },
  {
    id: 42,
    title: "Галактическая божественность",
    prompt: BASE_PROMPT + "Galactic cosmic art with starfield backgrounds, nebula lighting, celestial divine composition, space atmosphere with stellar formations",
    style: "cosmic"
  },
  {
    id: 43,
    title: "Космические нимбы",
    prompt: BASE_PROMPT + "Cosmic halos with starfield effects, galactic lighting, nebula divine atmosphere, celestial sacred composition",
    style: "cosmic"
  },
  {
    id: 44,
    title: "Небулярные иконы",
    prompt: BASE_PROMPT + "Nebula cosmic art with stellar backgrounds, galactic divine lighting, celestial sacred composition, space atmosphere",
    style: "cosmic"
  },
  {
    id: 45,
    title: "Межзвездная святость",
    prompt: BASE_PROMPT + "Interstellar sacred art with cosmic backgrounds, galactic lighting, nebula divine atmosphere, celestial composition",
    style: "cosmic"
  },
  {
    id: 46,
    title: "Планетарные святые",
    prompt: BASE_PROMPT + "Planetary cosmic art with celestial backgrounds, galactic divine lighting, space sacred atmosphere, stellar composition",
    style: "cosmic"
  },
  {
    id: 47,
    title: "Вселенские иконы",
    prompt: BASE_PROMPT + "Universal cosmic composition with galactic backgrounds, stellar divine lighting, celestial sacred atmosphere, space art",
    style: "cosmic"
  },
  {
    id: 48,
    title: "Космическая аура",
    prompt: BASE_PROMPT + "Cosmic divine aura with starfield backgrounds, galactic lighting, nebula sacred atmosphere, celestial composition",
    style: "cosmic"
  }
]

// Объединяем все промпты
const allIconPrompts = [
  ...classicalIconPrompts, 
  ...neonIconPrompts, 
  ...sacredIconPrompts, 
  ...holographicIconPrompts, 
  ...mysticalIconPrompts, 
  ...cosmicIconPrompts
]

// Функция генерации божественной иконы
async function generateDivineIcon(config, image1Base64, image2Base64) {
  try {
    const styleEmojis = {
      'classical': '📿',
      'neon': '⚡',
      'sacred': '🔯',
      'holographic': '🌈',
      'mystical': '🔮',
      'cosmic': '🌌'
    }
    
    const styleEmoji = styleEmojis[config.style] || '✨'
    console.log(`${styleEmoji} Создаю икону ${config.id}: ${config.title}`)
    console.log(`🎨 Стиль: ${config.style}`)
    
    const startTime = Date.now()
    
    // Используем Multi-Image Kontext Max для сохранения лиц
    const output = await replicate.run("flux-kontext-apps/multi-image-kontext-max", {
      input: {
        prompt: config.prompt,
        input_image_1: image1Base64,
        input_image_2: image2Base64,
        width: 1024,
        height: 1024,
        aspect_ratio: "1:1",
        num_inference_steps: 30,
        guidance_scale: 6.5,
        num_outputs: 1
      }
    })
    
    const endTime = Date.now()
    const generationTime = Math.round((endTime - startTime) / 1000)
    
    console.log(`⏱️ Время создания: ${generationTime}с`)
    console.log('✨ Икона освящена!')
    
    if (Array.isArray(output) && output.length > 0) {
      return { 
        success: true, 
        image_url: output[0],
        generation_time: generationTime,
        config: config
      }
    } else if (typeof output === 'string') {
      return { 
        success: true, 
        image_url: output,
        generation_time: generationTime,
        config: config
      }
    } else {
      throw new Error('Неожиданный формат ответа от API')
    }
    
  } catch (error) {
    console.error(`❌ Ошибка создания иконы ${config.id}:`, error.message)
    return {
      success: false,
      error: error.message,
      config: config
    }
  }
}

// Основная функция создания мега-храма
async function createMegaDivineTemple() {
  console.log('🕉️💻 Создаём Мега-Храм Божественных Темплейтов...\n')
  console.log('📿 8 Классических (пастельные цвета)')
  console.log('⚡ 8 Неон-божественных (киберпанк)')
  console.log('🔯 8 Священная геометрия (мандалы и руны ИИ)')
  console.log('🌈 8 Голографических (призматические эффекты)')
  console.log('🔮 8 Мистических кристальных (аметисты и кварцы)')
  console.log('🌌 8 Космических звездных (галактические фоны)')
  console.log('🎭 Женщина слева, мужчина справа, множество рук\n')
  
  // Проверяем наличие фотографий
  try {
    await fs.access(PHOTO_1_PATH)
    await fs.access(PHOTO_2_PATH)
    console.log(`✅ Богиня найдена: ${PHOTO_1_PATH}`)
    console.log(`✅ Бог найден: ${PHOTO_2_PATH}`)
  } catch (error) {
    console.error(`❌ Божественные образы не найдены:`, error.message)
    return
  }
  
  // Читаем и конвертируем изображения в base64
  console.log('\n📖 Читаем священные образы...')
  const photo1Buffer = await fs.readFile(PHOTO_1_PATH)
  const photo2Buffer = await fs.readFile(PHOTO_2_PATH)
  
  const photo1Base64 = `data:image/jpeg;base64,${photo1Buffer.toString('base64')}`
  const photo2Base64 = `data:image/jpeg;base64,${photo2Buffer.toString('base64')}`
  
  console.log(`✅ Богиня: ${Math.round(photo1Buffer.length / 1024)}KB`)
  console.log(`✅ Бог: ${Math.round(photo2Buffer.length / 1024)}KB`)
  
  // Создаем священную мегадиректорию
  const timestamp = new Date().toISOString().replace(/[:.-]/g, '_')
  const outputDir = path.join(process.cwd(), 'output', 'mega-divine-temple', `mega_temple_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`\n🏛️ Создан мегахрам: ${outputDir}\n`)
  
  // Копируем исходные образы
  await fs.copyFile(PHOTO_1_PATH, path.join(outputDir, 'original_goddess.jpg'))
  await fs.copyFile(PHOTO_2_PATH, path.join(outputDir, 'original_god.jpg'))
  console.log('📋 Божественные образы сохранены\n')
  
  // Создаём каждую икону
  const results = []
  let successCount = 0
  const totalStartTime = Date.now()
  
  for (let i = 0; i < allIconPrompts.length; i++) {
    const config = allIconPrompts[i]
    
    const styleNames = {
      'classical': 'КЛАССИЧЕСКАЯ ПАСТЕЛЬНАЯ',
      'neon': 'НЕОН-БОЖЕСТВЕННАЯ',
      'sacred': 'СВЯЩЕННАЯ ГЕОМЕТРИЯ',
      'holographic': 'ГОЛОГРАФИЧЕСКАЯ',
      'mystical': 'МИСТИЧЕСКАЯ КРИСТАЛЬНАЯ',
      'cosmic': 'КОСМИЧЕСКАЯ ЗВЕЗДНАЯ'
    }
    
    const styleEmojis = {
      'classical': '📿🌟',
      'neon': '⚡🔮',
      'sacred': '🔯✨',
      'holographic': '🌈💫',
      'mystical': '🔮💎',
      'cosmic': '🌌⭐'
    }
    
    const styleSymbol = styleEmojis[config.style] || '✨🎨'
    const styleText = styleNames[config.style] || config.style.toUpperCase()
    
    console.log(`\n${'✨'.repeat(70)}`)
    console.log(`${styleSymbol} ИКОНА [${i + 1}/48] - ${styleText}`)
    console.log(`✨ ${config.title.toUpperCase()}`)
    console.log(`${'✨'.repeat(70)}`)
    
    try {
      const result = await generateDivineIcon(
        config,
        photo1Base64,
        photo2Base64
      )
      
      if (result.success && result.image_url) {
        // Скачиваем священное изображение
        console.log('📥 Скачиваем божественную икону...')
        const response = await axios.get(result.image_url, {
          responseType: 'arraybuffer'
        })
        
        const imageBuffer = response.data
        
        const fileName = `icon_${config.id.toString().padStart(2, '0')}_${config.style}_${config.title.replace(/[^a-zA-Z0-9а-яА-Я]/g, '_').toLowerCase()}.jpg`
        const filePath = path.join(outputDir, fileName)
        
        // Сохраняем священное изображение
        await fs.writeFile(filePath, Buffer.from(imageBuffer))
        
        result.local_path = filePath
        result.file_size = Math.round(imageBuffer.length / 1024)
        
        results.push(result)
        successCount++
        
        console.log(`🏛️ Икона освящена: ${fileName}`)
        console.log(`📊 Размер святыни: ${result.file_size}KB`)
        console.log(`🔗 Божественная ссылка: ${result.image_url}`)
        
        // Молитвенная пауза между созданием икон
        if (i < allIconPrompts.length - 1) {
          console.log('🙏 Молитвенная пауза 2 секунды...')
          await new Promise(resolve => setTimeout(resolve, 2000))
        }
        
      } else {
        console.log(`❌ Икона не освятилась: ${result.error}`)
        results.push(result)
      }
    } catch (error) {
      console.log(`❌ Божественная ошибка: ${error.message}`)
      results.push({
        success: false,
        error: error.message,
        config: config
      })
    }
  }
  
  const totalEndTime = Date.now()
  const totalTime = Math.round((totalEndTime - totalStartTime) / 1000)
  
  // Создаем мегахрам HTML для просмотра всех икон
  await createMegaTempleHTML(results, outputDir, totalTime)
  
  // Выводим итоговую священную статистику
  const styleStats = {}
  for (const style of ['classical', 'neon', 'sacred', 'holographic', 'mystical', 'cosmic']) {
    styleStats[style] = results.filter(r => r.success && r.config.style === style).length
  }
  
  console.log(`\n${'🕉️'.repeat(30)}`)
  console.log(`🕉️💻 МЕГА-ХРАМ БОЖЕСТВЕННЫХ ТЕМПЛЕЙТОВ СОЗДАН!`)
  console.log(`📊 Всего освящено: ${successCount}/48 икон`)
  console.log(`📿 Классических: ${styleStats.classical}/8`)
  console.log(`⚡ Неон-божественных: ${styleStats.neon}/8`)
  console.log(`🔯 Священная геометрия: ${styleStats.sacred}/8`)
  console.log(`🌈 Голографических: ${styleStats.holographic}/8`)
  console.log(`🔮 Мистических: ${styleStats.mystical}/8`)
  console.log(`🌌 Космических: ${styleStats.cosmic}/8`)
  console.log(`⏱️ Время священного марафона: ${Math.round(totalTime / 60)} минут ${totalTime % 60} секунд`)
  console.log(`🏛️ Мегахрам: ${outputDir}`)
  console.log(`🌐 Виртуальная галерея: ${path.join(outputDir, 'mega_temple.html')}`)
  console.log(`${'🕉️'.repeat(30)}`)
  
  return results
}

// Создание мегахрама HTML для всех 48 икон
async function createMegaTempleHTML(results, outputDir, totalTime) {
  const successResults = results.filter(r => r.success)
  
  // Группируем результаты по стилям
  const styleGroups = {}
  for (const style of ['classical', 'neon', 'sacred', 'holographic', 'mystical', 'cosmic']) {
    styleGroups[style] = results.filter(r => r.success && r.config.style === style)
  }
  
  const avgTime = successResults.length > 0 ? 
    Math.round(successResults.reduce((sum, r) => sum + r.generation_time, 0) / successResults.length) : 0
  
  // Конфигурация стилей
  const styleConfigs = {
    'classical': {
      title: '📿 КЛАССИЧЕСКИЕ ПАСТЕЛЬНЫЕ ИКОНЫ',
      card_class: 'classical-card',
      title_class: 'classical-title',
      badge_class: 'classical-badge',
      details_class: 'classical-details',
      header_class: 'classical-header',
      emoji: '📿',
      description: 'Православная икона с пастельными тонами'
    },
    'neon': {
      title: '⚡ НЕОН-БОЖЕСТВЕННЫЕ КИБЕРПАНК ИКОНЫ',
      card_class: 'neon-card',
      title_class: 'neon-title',
      badge_class: 'neon-badge',
      details_class: 'neon-details',
      header_class: 'neon-header',
      emoji: '⚡',
      description: 'Киберпанк с неоновыми элементами'
    },
    'sacred': {
      title: '🔯 СВЯЩЕННАЯ ГЕОМЕТРИЯ И РУНЫ ИИ',
      card_class: 'sacred-card',
      title_class: 'sacred-title',
      badge_class: 'sacred-badge',
      details_class: 'sacred-details',
      header_class: 'sacred-header',
      emoji: '🔯',
      description: 'Священная геометрия с квантовыми рунами'
    },
    'holographic': {
      title: '🌈 ГОЛОГРАФИЧЕСКИЕ БОЖЕСТВЕННЫЕ ИКОНЫ',
      card_class: 'holographic-card',
      title_class: 'holographic-title',
      badge_class: 'holographic-badge',
      details_class: 'holographic-details',
      header_class: 'holographic-header',
      emoji: '🌈',
      description: 'Голографические эффекты с радужными нимбами'
    },
    'mystical': {
      title: '🔮 МИСТИЧЕСКИЕ КРИСТАЛЬНЫЕ ИКОНЫ',
      card_class: 'mystical-card',
      title_class: 'mystical-title',
      badge_class: 'mystical-badge',
      details_class: 'mystical-details',
      header_class: 'mystical-header',
      emoji: '🔮',
      description: 'Кристальные структуры с мистическими символами'
    },
    'cosmic': {
      title: '🌌 КОСМИЧЕСКИЕ ЗВЕЗДНЫЕ ИКОНЫ',
      card_class: 'cosmic-card',
      title_class: 'cosmic-title',
      badge_class: 'cosmic-badge',
      details_class: 'cosmic-details',
      header_class: 'cosmic-header',
      emoji: '🌌',
      description: 'Космические пейзажи с галактическими нимбами'
    }
  }
  
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🕉️💻 Мега-Храм ${successResults.length} Божественных Икон</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: radial-gradient(circle, #0a0a2e 0%, #16213e 50%, #0a0a0a 100%);
            color: #ffffff;
            margin: 0;
            padding: 20px;
            min-height: 100vh;
        }
        .mega-temple {
            max-width: 1800px;
            margin: 0 auto;
        }
        .main-altar {
            text-align: center;
            margin-bottom: 50px;
            background: linear-gradient(135deg, rgba(255,215,0,0.15) 0%, rgba(138,43,226,0.15) 20%, rgba(0,191,255,0.15) 40%, rgba(255,20,147,0.15) 60%, rgba(147,112,219,0.15) 80%, rgba(72,61,139,0.15) 100%);
            padding: 60px;
            border-radius: 30px;
            border: 3px solid rgba(255,215,0,0.4);
            box-shadow: 0 0 60px rgba(255,215,0,0.3);
        }
        .main-altar h1 {
            margin: 0;
            font-size: 4.5em;
            background: linear-gradient(45deg, #FFD700, #FF6B6B, #4ECDC4, #45B7D1, #96CEB4, #00BFFF, #FF1493, #9370DB, #4169E1);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.5);
            margin-bottom: 25px;
        }
        .mega-stats {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
            gap: 15px;
            margin-bottom: 50px;
        }
        .mega-stat {
            background: rgba(255,215,0,0.1);
            padding: 20px;
            border-radius: 20px;
            text-align: center;
            border: 2px solid rgba(255,215,0,0.3);
            box-shadow: 0 5px 20px rgba(255,215,0,0.15);
        }
        .mega-stat-number {
            font-size: 2.2em;
            font-weight: bold;
            color: #FFD700;
            text-shadow: 0 0 15px rgba(255,215,0,0.6);
        }
        .style-sections {
            margin-bottom: 50px;
        }
        .style-header {
            text-align: center;
            margin: 50px 0 30px 0;
            padding: 30px;
            border-radius: 20px;
            font-size: 2.2em;
            font-weight: bold;
        }
        .classical-header {
            background: linear-gradient(135deg, rgba(255,215,0,0.2) 0%, rgba(255,182,193,0.2) 100%);
            color: #FFD700;
            border: 2px solid rgba(255,215,0,0.4);
        }
        .neon-header {
            background: linear-gradient(135deg, rgba(0,191,255,0.2) 0%, rgba(138,43,226,0.2) 100%);
            color: #00BFFF;
            border: 2px solid rgba(0,191,255,0.4);
        }
        .sacred-header {
            background: linear-gradient(135deg, rgba(255,20,147,0.2) 0%, rgba(148,0,211,0.2) 100%);
            color: #FF1493;
            border: 2px solid rgba(255,20,147,0.4);
        }
        .holographic-header {
            background: linear-gradient(135deg, rgba(255,105,180,0.2) 0%, rgba(127,255,212,0.2) 50%, rgba(255,215,0,0.2) 100%);
            color: #FF69B4;
            border: 2px solid rgba(255,105,180,0.4);
        }
        .mystical-header {
            background: linear-gradient(135deg, rgba(147,112,219,0.2) 0%, rgba(138,43,226,0.2) 100%);
            color: #9370DB;
            border: 2px solid rgba(147,112,219,0.4);
        }
        .cosmic-header {
            background: linear-gradient(135deg, rgba(72,61,139,0.2) 0%, rgba(25,25,112,0.2) 100%);
            color: #4169E1;
            border: 2px solid rgba(72,61,139,0.4);
        }
        .icons-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
            gap: 25px;
            margin: 30px 0;
        }
        .icon-card {
            border-radius: 25px;
            padding: 25px;
            transition: all 0.3s ease;
            box-shadow: 0 10px 30px rgba(0,0,0,0.3);
        }
        .classical-card {
            background: linear-gradient(135deg, rgba(255,215,0,0.1) 0%, rgba(255,182,193,0.1) 100%);
            border: 2px solid rgba(255,215,0,0.3);
        }
        .neon-card {
            background: linear-gradient(135deg, rgba(0,191,255,0.1) 0%, rgba(138,43,226,0.1) 100%);
            border: 2px solid rgba(0,191,255,0.3);
        }
        .sacred-card {
            background: linear-gradient(135deg, rgba(255,20,147,0.1) 0%, rgba(148,0,211,0.1) 100%);
            border: 2px solid rgba(255,20,147,0.3);
        }
        .holographic-card {
            background: linear-gradient(135deg, rgba(255,105,180,0.1) 0%, rgba(127,255,212,0.1) 50%, rgba(255,215,0,0.1) 100%);
            border: 2px solid rgba(255,105,180,0.3);
        }
        .mystical-card {
            background: linear-gradient(135deg, rgba(147,112,219,0.1) 0%, rgba(138,43,226,0.1) 100%);
            border: 2px solid rgba(147,112,219,0.3);
        }
        .cosmic-card {
            background: linear-gradient(135deg, rgba(72,61,139,0.1) 0%, rgba(25,25,112,0.1) 100%);
            border: 2px solid rgba(72,61,139,0.3);
        }
        .icon-card:hover {
            transform: translateY(-8px) scale(1.02);
            box-shadow: 0 20px 50px rgba(255,215,0,0.2);
        }
        .classical-card:hover { border-color: rgba(255,215,0,0.6); }
        .neon-card:hover { border-color: rgba(0,191,255,0.6); }
        .sacred-card:hover { border-color: rgba(255,20,147,0.6); }
        .holographic-card:hover { border-color: rgba(255,105,180,0.6); }
        .mystical-card:hover { border-color: rgba(147,112,219,0.6); }
        .cosmic-card:hover { border-color: rgba(72,61,139,0.6); }
        .icon-image {
            width: 100%;
            border-radius: 20px;
            margin-bottom: 20px;
            border: 3px solid rgba(255,255,255,0.2);
        }
        .icon-title {
            font-size: 1.3em;
            font-weight: bold;
            margin-bottom: 15px;
            text-align: center;
        }
        .classical-title { color: #FFD700; }
        .neon-title { color: #00BFFF; }
        .sacred-title { color: #FF1493; }
        .holographic-title { color: #FF69B4; }
        .mystical-title { color: #9370DB; }
        .cosmic-title { color: #4169E1; }
        .icon-details {
            background: rgba(0,0,0,0.4);
            padding: 15px;
            border-radius: 15px;
            margin-bottom: 15px;
            font-family: monospace;
            font-size: 0.9em;
        }
        .classical-details { border-left: 4px solid #FFD700; }
        .neon-details { border-left: 4px solid #00BFFF; }
        .sacred-details { border-left: 4px solid #FF1493; }
        .holographic-details { border-left: 4px solid #FF69B4; }
        .mystical-details { border-left: 4px solid #9370DB; }
        .cosmic-details { border-left: 4px solid #4169E1; }
        .divine-badge {
            display: inline-block;
            padding: 5px 10px;
            border-radius: 15px;
            font-size: 0.8em;
            font-weight: bold;
            margin: 5px 3px 0 0;
        }
        .classical-badge {
            background: rgba(255,215,0,0.2);
            border: 1px solid rgba(255,215,0,0.4);
            color: #FFD700;
        }
        .neon-badge {
            background: rgba(0,191,255,0.2);
            border: 1px solid rgba(0,191,255,0.4);
            color: #00BFFF;
        }
        .sacred-badge {
            background: rgba(255,20,147,0.2);
            border: 1px solid rgba(255,20,147,0.4);
            color: #FF1493;
        }
        .holographic-badge {
            background: rgba(255,105,180,0.2);
            border: 1px solid rgba(255,105,180,0.4);
            color: #FF69B4;
        }
        .mystical-badge {
            background: rgba(147,112,219,0.2);
            border: 1px solid rgba(147,112,219,0.4);
            color: #9370DB;
        }
        .cosmic-badge {
            background: rgba(72,61,139,0.2);
            border: 1px solid rgba(72,61,139,0.4);
            color: #4169E1;
        }
        .originals-shrine {
            display: flex;
            gap: 30px;
            margin-bottom: 50px;
            justify-content: center;
        }
        .original-card {
            background: rgba(255,255,255,0.05);
            padding: 25px;
            border-radius: 20px;
            text-align: center;
            border: 2px solid rgba(255,215,0,0.3);
        }
        .original-card img {
            max-width: 150px;
            max-height: 150px;
            border-radius: 15px;
            object-fit: cover;
            border: 3px solid rgba(255,215,0,0.5);
        }
        .original-card h3 {
            color: #FFD700;
            margin: 15px 0 5px 0;
        }
    </style>
</head>
<body>
    <div class="mega-temple">
        <div class="main-altar">
            <h1>🕉️💻 Мега-Храм ${successResults.length} Божественных Икон</h1>
            <div style="font-size: 1.4em; color: #FFD700; margin-bottom: 30px;">
                Священная коллекция многоруких божеств в 6 различных стилях
            </div>
            <p style="font-size: 1.1em;">Классические • Неоновые • Священные • Голографические • Мистические • Космические</p>
        </div>
        
        <div class="mega-stats">
            <div class="mega-stat">
                <div class="mega-stat-number">${successResults.length}</div>
                <div>Освящённых икон</div>
            </div>
            <div class="mega-stat">
                <div class="mega-stat-number">6</div>
                <div>Стилей</div>
            </div>
            <div class="mega-stat">
                <div class="mega-stat-number">${avgTime}с</div>
                <div>Среднее время</div>
            </div>
            <div class="mega-stat">
                <div class="mega-stat-number">${Math.round(totalTime / 60)}м</div>
                <div>Общее время</div>
            </div>
        </div>

        <div class="originals-shrine">
            <div class="original-card">
                <h3>👩 Божественная Богиня</h3>
                <img src="original_goddess.jpg" alt="Goddess">
                <p>Левая сторона икон</p>
            </div>
            <div class="original-card">
                <h3>👨 Священный Бог</h3>
                <img src="original_god.jpg" alt="God">
                <p>Правая сторона икон</p>
            </div>
        </div>

        <div class="style-sections">`
  
  // Генерируем секции для каждого стиля
  for (const [styleType, images] of Object.entries(styleGroups)) {
    if (images.length > 0 && styleConfigs[styleType]) {
      const config = styleConfigs[styleType]
      
      html += `
            <div class="${config.header_class}">
                ${config.title} (${images.length}/8)
            </div>
            <div class="icons-grid">
                ${images.map(result => {
                  const config = result.config
                  const speedBadge = result.generation_time < 20 ? "⚡ Быстрое" : "🧘 Медленное"
                  
                  return `
                    <div class="icon-card ${styleConfigs[styleType].card_class}">
                        <div class="icon-title ${styleConfigs[styleType].title_class}">${styleConfigs[styleType].emoji} ${config.title}</div>
                        <img src="${path.basename(result.local_path)}" alt="${config.title}" class="icon-image">
                        <span class="divine-badge ${styleConfigs[styleType].badge_class}">${speedBadge}</span>
                        <span class="divine-badge ${styleConfigs[styleType].badge_class}">${result.generation_time}с</span>
                        <span class="divine-badge ${styleConfigs[styleType].badge_class}">${result.file_size}KB</span>
                        <div class="icon-details ${styleConfigs[styleType].details_class}">
🎨 Стиль: ${styleConfigs[styleType].description}
👥 Композиция: Женщина слева, мужчина справа
🤲 Особенность: Множество рук с символами кодинга
☁️ Элементы: Облако Телеграм с рунами ИИ
⭕ Промпт: ${config.prompt.substring(BASE_PROMPT.length, BASE_PROMPT.length + 80)}...
                        </div>
                    </div>
                  `
                }).join('')}
            </div>`
    }
  }
  
  html += `
        </div>
    </div>
</body>
</html>`

  const htmlPath = path.join(outputDir, 'mega_temple.html')
  await fs.writeFile(htmlPath, html)
  console.log(`\n🏛️ Мегахрам HTML создан: ${htmlPath}`)
  
  // Автоматическое открытие мегахрама
  console.log(`\n🌐 Открываем врата мегахрама: ${htmlPath}`)
  
  const { exec } = require('child_process')
  exec(`open "${htmlPath}"`, (error) => {
    if (error) {
      console.log('🔄 Пробуем Chrome...')
      exec(`open -a "Google Chrome" "${htmlPath}"`, (error2) => {
        if (error2) {
          exec(`open -a Safari "${htmlPath}"`, (error3) => {
            if (error3) {
              console.log('⚠️ Откройте мегахрам вручную:')
              console.log(`🏛️ ${htmlPath}`)
            } else {
              console.log('✅ Мегахрам открыт в Safari')
            }
          })
        } else {
          console.log('✅ Мегахрам открыт в Chrome')
        }
      })
    } else {
      console.log('✅ Врата мегахрама открыты!')
    }
  })
}

// Запуск создания мега-храма
createMegaDivineTemple()
  .then(results => {
    const successCount = results.filter(r => r.success).length
    if (successCount > 0) {
      console.log('\n🎉 Священный марафон мега-храма завершён!')
      console.log(`🕉️ Создано ${successCount} божественных икон`)
      console.log('📿 Божества вайб-кодинга благословляют ваш код!')
      
      // Финальная пауза
      setTimeout(() => {
        process.exit(0)
      }, 5000)
    } else {
      console.log('\n💥 Священные силы иссякли')
      process.exit(0)
    }
  })
  .catch(error => {
    console.error('💥 Мегакризис:', error)
    process.exit(1)
  })
