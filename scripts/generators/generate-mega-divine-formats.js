#!/usr/bin/env node

/**
 * 🕉️💻 МЕГА-ГЕНЕРАТОР БОЖЕСТВЕННЫХ ФОРМАТОВ
 * 
 * Создаём 12 вариантов в 6 различных стилях x 2 формата:
 * - 📱 Портрет (9:16) + 🖥️ Ландшафт (16:9)
 * 
 * 6 СТИЛЕЙ:
 * - Классические (пастельные цвета)
 * - Неон-божественные (киберпанк) 
 * - Священная геометрия (мандалы и руны ИИ)
 * - Голографические (призматические эффекты)
 * - Мистические кристальные (аметисты)
 * - Космические звездные (галактики)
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
- Left side: serene man with multiple arms in coding poses, hands displaying tech symbols (screens, circuits, data flows, quantum symbols)
- Right side: ethereal woman with multiple graceful arms in coding gestures, each hand holding different programming symbols (keyboards, code snippets, binary patterns, AI runes)
- Between them: glowing "и AI" text with luminous artificial intelligence runes arranged in sacred geometry patterns
- Above them: floating Telegram cloud with mystical AI runes and coding symbols
- Both figures have serene expressions, divine halos, and peaceful spiritual presence
- Background style: `

// 6 СТИЛЕЙ x 2 ФОРМАТА = 12 ИКОН
const allIconPrompts = [
  // 1. КЛАССИЧЕСКИЙ СТИЛЬ (2 формата)
  {
    id: 1,
    title: "Классическая православная 📱",
    prompt: BASE_PROMPT + "Orthodox icon style with pastel colors, soft lighting, traditional religious iconography, gentle divine atmosphere, peaceful expression, golden halos, soft shadows, classical composition, PORTRAIT ORIENTATION with vertical emphasis",
    style: "classical",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 2,
    title: "Классическая православная 🖥️",
    prompt: BASE_PROMPT + "Orthodox icon style with pastel colors, soft lighting, traditional religious iconography, gentle divine atmosphere, peaceful expression, golden halos, soft shadows, classical composition, LANDSCAPE ORIENTATION with horizontal emphasis",
    style: "classical",
    format: "landscape",
    width: 1344,
    height: 768,
    aspect_ratio: "16:9"
  },

  // 2. НЕОН СТИЛЬ (2 формата)
  {
    id: 3,
    title: "Неон киберпанк 📱",
    prompt: BASE_PROMPT + "Cyberpunk style with neon elements, electric blue and purple lighting, futuristic digital art, glowing halos, neon circuit patterns, high contrast, vibrant electric colors, PORTRAIT ORIENTATION with vertical emphasis",
    style: "neon",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 4,
    title: "Неон киберпанк 🖥️",
    prompt: BASE_PROMPT + "Cyberpunk style with neon elements, electric blue and purple lighting, futuristic digital art, glowing halos, neon circuit patterns, high contrast, vibrant electric colors, LANDSCAPE ORIENTATION with horizontal emphasis",
    style: "neon",
    format: "landscape",
    width: 1344,
    height: 768,
    aspect_ratio: "16:9"
  },

  // 3. СВЯЩЕННАЯ ГЕОМЕТРИЯ (2 формата)
  {
    id: 5,
    title: "Священная геометрия 📱",
    prompt: BASE_PROMPT + "Sacred geometry patterns, mystical symbols, quantum runes, geometric mandala backgrounds, intricate sacred designs, spiritual symbolism, mathematical precision, cosmic harmony, PORTRAIT ORIENTATION with vertical emphasis",
    style: "sacred",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 6,
    title: "Священная геометрия 🖥️",
    prompt: BASE_PROMPT + "Sacred geometry patterns, mystical symbols, quantum runes, geometric mandala backgrounds, intricate sacred designs, spiritual symbolism, mathematical precision, cosmic harmony, LANDSCAPE ORIENTATION with horizontal emphasis",
    style: "sacred",
    format: "landscape",
    width: 1344,
    height: 768,
    aspect_ratio: "16:9"
  },

  // 4. ГОЛОГРАФИЧЕСКИЙ СТИЛЬ (2 формата)
  {
    id: 7,
    title: "Голографическая радуга 📱",
    prompt: BASE_PROMPT + "Holographic iridescent effects, rainbow prismatic lighting, shifting colors, ethereal translucent appearance, crystal-like textures, rainbow halos, prismatic refraction, PORTRAIT ORIENTATION with vertical emphasis",
    style: "holographic",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 8,
    title: "Голографическая радуга 🖥️",
    prompt: BASE_PROMPT + "Holographic iridescent effects, rainbow prismatic lighting, shifting colors, ethereal translucent appearance, crystal-like textures, rainbow halos, prismatic refraction, LANDSCAPE ORIENTATION with horizontal emphasis",
    style: "holographic",
    format: "landscape",
    width: 1344,
    height: 768,
    aspect_ratio: "16:9"
  },

  // 5. МИСТИЧЕСКИЙ КРИСТАЛЬНЫЙ (2 формата)
  {
    id: 9,
    title: "Мистические кристаллы 📱",
    prompt: BASE_PROMPT + "Mystical crystal formations, amethyst and quartz textures, magical glowing gems, crystalline structures, violet and purple mystical lighting, enchanted atmosphere, PORTRAIT ORIENTATION with vertical emphasis",
    style: "mystical",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 10,
    title: "Мистические кристаллы 🖥️",
    prompt: BASE_PROMPT + "Mystical crystal formations, amethyst and quartz textures, magical glowing gems, crystalline structures, violet and purple mystical lighting, enchanted atmosphere, LANDSCAPE ORIENTATION with horizontal emphasis",
    style: "mystical",
    format: "landscape",
    width: 1344,
    height: 768,
    aspect_ratio: "16:9"
  },

  // 6. КОСМИЧЕСКИЙ СТИЛЬ (2 формата)
  {
    id: 11,
    title: "Космическая галактика 📱",
    prompt: BASE_PROMPT + "Cosmic space background, starfield, galaxy patterns, nebula colors, celestial bodies, space dust, stellar formations, cosmic rays, deep space atmosphere, PORTRAIT ORIENTATION with vertical emphasis",
    style: "cosmic",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 12,
    title: "Космическая галактика 🖥️",
    prompt: BASE_PROMPT + "Cosmic space background, starfield, galaxy patterns, nebula colors, celestial bodies, space dust, stellar formations, cosmic rays, deep space atmosphere, LANDSCAPE ORIENTATION with horizontal emphasis",
    style: "cosmic",
    format: "landscape",
    width: 1344,
    height: 768,
    aspect_ratio: "16:9"
  }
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
    
    const formatEmojis = {
      'portrait': '📱',
      'landscape': '🖥️'
    }
    
    const styleEmoji = styleEmojis[config.style] || '✨'
    const formatEmoji = formatEmojis[config.format] || '📐'
    console.log(`${styleEmoji}${formatEmoji} Создаю икону ${config.id}: ${config.title}`)
    console.log(`🎨 Стиль: ${config.style}`)
    console.log(`📐 Формат: ${config.format} (${config.aspect_ratio})`)
    
    const startTime = Date.now()
    
    // Используем Multi-Image Kontext Max для сохранения лиц
    const output = await replicate.run("flux-kontext-apps/multi-image-kontext-max", {
      input: {
        prompt: config.prompt,
        input_image_1: image1Base64,
        input_image_2: image2Base64,
        width: config.width,
        height: config.height,
        aspect_ratio: config.aspect_ratio,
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
async function createMegaDivineFormats() {
  console.log('🕉️💻 Создаём Мега-Храм Божественных Форматов...\n')
  console.log('📱 Портрет (9:16) + 🖥️ Ландшафт (16:9)')
  console.log('🎨 6 стилей x 2 формата = 12 икон')
  console.log('📿 Классические • ⚡ Неоновые • 🔯 Священные • 🌈 Голографические • 🔮 Мистические • 🌌 Космические\n')
  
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
  const outputDir = path.join(process.cwd(), 'output', 'mega-divine-formats', `mega_formats_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`\n🏛️ Создан мегахрам форматов: ${outputDir}\n`)
  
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
    
    const formatNames = {
      'portrait': 'ПОРТРЕТ 9:16',
      'landscape': 'ЛАНДШАФТ 16:9'
    }
    
    const styleEmojis = {
      'classical': '📿🌟',
      'neon': '⚡🔮',
      'sacred': '🔯✨',
      'holographic': '🌈💫',
      'mystical': '🔮💎',
      'cosmic': '🌌⭐'
    }
    
    const formatEmojis = {
      'portrait': '📱',
      'landscape': '🖥️'
    }
    
    const styleSymbol = styleEmojis[config.style] || '✨🎨'
    const formatSymbol = formatEmojis[config.format] || '📐'
    const styleText = styleNames[config.style] || config.style.toUpperCase()
    const formatText = formatNames[config.format] || config.format.toUpperCase()
    
    console.log(`\n${'✨'.repeat(80)}`)
    console.log(`${styleSymbol}${formatSymbol} ИКОНА [${i + 1}/12] - ${styleText} ${formatText}`)
    console.log(`✨ ${config.title.toUpperCase()}`)
    console.log(`📐 Размер: ${config.width}x${config.height} (${config.aspect_ratio})`)
    console.log(`${'✨'.repeat(80)}`)
    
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
        
        const fileName = `icon_${config.id.toString().padStart(2, '0')}_${config.style}_${config.format}_${config.title.replace(/[^a-zA-Z0-9а-яА-Я]/g, '_').toLowerCase()}.jpg`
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
  await createMegaFormatsHTML(results, outputDir, totalTime)
  
  // Выводим итоговую священную статистику
  const styleStats = {}
  const formatStats = {}
  
  for (const style of ['classical', 'neon', 'sacred', 'holographic', 'mystical', 'cosmic']) {
    styleStats[style] = results.filter(r => r.success && r.config.style === style).length
  }
  
  for (const format of ['portrait', 'landscape']) {
    formatStats[format] = results.filter(r => r.success && r.config.format === format).length
  }
  
  console.log(`\n${'🕉️'.repeat(30)}`)
  console.log(`🕉️💻 МЕГА-ХРАМ БОЖЕСТВЕННЫХ ФОРМАТОВ СОЗДАН!`)
  console.log(`📊 Всего освящено: ${successCount}/12 икон`)
  console.log(`📿 Классических: ${styleStats.classical}/2`)
  console.log(`⚡ Неон-божественных: ${styleStats.neon}/2`)
  console.log(`🔯 Священная геометрия: ${styleStats.sacred}/2`)
  console.log(`🌈 Голографических: ${styleStats.holographic}/2`)
  console.log(`🔮 Мистических: ${styleStats.mystical}/2`)
  console.log(`🌌 Космических: ${styleStats.cosmic}/2`)
  console.log(`📱 Портретов (9:16): ${formatStats.portrait}/6`)
  console.log(`🖥️ Ландшафтов (16:9): ${formatStats.landscape}/6`)
  console.log(`⏱️ Время священного марафона: ${Math.round(totalTime / 60)} минут ${totalTime % 60} секунд`)
  console.log(`🏛️ Мегахрам: ${outputDir}`)
  console.log(`🌐 Виртуальная галерея: ${path.join(outputDir, 'mega_formats_temple.html')}`)
  console.log(`${'🕉️'.repeat(30)}`)
  
  return results
}

// Создание мегахрама HTML для всех 12 икон
async function createMegaFormatsHTML(results, outputDir, totalTime) {
  const successResults = results.filter(r => r.success)
  
  // Группируем результаты по стилям и форматам
  const styleGroups = {}
  for (const style of ['classical', 'neon', 'sacred', 'holographic', 'mystical', 'cosmic']) {
    styleGroups[style] = {
      portrait: results.filter(r => r.success && r.config.style === style && r.config.format === 'portrait'),
      landscape: results.filter(r => r.success && r.config.style === style && r.config.format === 'landscape')
    }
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
    <title>🕉️💻 Мега-Храм ${successResults.length} Божественных Форматов</title>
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
        .formats-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 30px;
            margin: 30px 0;
        }
        .format-column {
            display: flex;
            flex-direction: column;
            gap: 25px;
        }
        .format-header {
            text-align: center;
            padding: 20px;
            border-radius: 15px;
            font-size: 1.5em;
            font-weight: bold;
        }
        .portrait-header {
            background: rgba(255,20,147,0.2);
            color: #FF1493;
            border: 2px solid rgba(255,20,147,0.4);
        }
        .landscape-header {
            background: rgba(0,191,255,0.2);
            color: #00BFFF;
            border: 2px solid rgba(0,191,255,0.4);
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
        .portrait-image {
            max-height: 350px;
            object-fit: cover;
        }
        .landscape-image {
            max-height: 200px;
            object-fit: cover;
        }
        .icon-title {
            font-size: 1.2em;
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
            padding: 12px;
            border-radius: 12px;
            margin-bottom: 12px;
            font-family: monospace;
            font-size: 0.8em;
        }
        .classical-details { border-left: 4px solid #FFD700; }
        .neon-details { border-left: 4px solid #00BFFF; }
        .sacred-details { border-left: 4px solid #FF1493; }
        .holographic-details { border-left: 4px solid #FF69B4; }
        .mystical-details { border-left: 4px solid #9370DB; }
        .cosmic-details { border-left: 4px solid #4169E1; }
        .divine-badge {
            display: inline-block;
            padding: 4px 8px;
            border-radius: 12px;
            font-size: 0.7em;
            font-weight: bold;
            margin: 4px 2px 0 0;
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
            <h1>🕉️💻 Мега-Храм Божественных Форматов</h1>
            <div style="font-size: 1.4em; color: #FFD700; margin-bottom: 30px;">
                6 стилей в двух форматах каждый
            </div>
            <p style="font-size: 1.1em;">📱 Портрет (9:16) + 🖥️ Ландшафт (16:9)</p>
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
                <div class="mega-stat-number">2</div>
                <div>Формата</div>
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
  for (const [styleType, formats] of Object.entries(styleGroups)) {
    if ((formats.portrait.length > 0 || formats.landscape.length > 0) && styleConfigs[styleType]) {
      const config = styleConfigs[styleType]
      const totalForStyle = formats.portrait.length + formats.landscape.length
      
      html += `
            <div class="${config.header_class}">
                ${config.title} (${totalForStyle}/2)
            </div>
            <div class="formats-grid">
                <div class="format-column">
                    <div class="portrait-header">📱 ПОРТРЕТ 9:16</div>
                    ${formats.portrait.map(result => {
                      const config = result.config
                      const speedBadge = result.generation_time < 20 ? "⚡ Быстрое" : "🧘 Медленное"
                      
                      return `
                        <div class="icon-card ${styleConfigs[styleType].card_class}">
                            <div class="icon-title ${styleConfigs[styleType].title_class}">${styleConfigs[styleType].emoji} ${config.title}</div>
                            <img src="${path.basename(result.local_path)}" alt="${config.title}" class="icon-image portrait-image">
                            <span class="divine-badge ${styleConfigs[styleType].badge_class}">${speedBadge}</span>
                            <span class="divine-badge ${styleConfigs[styleType].badge_class}">${result.generation_time}с</span>
                            <span class="divine-badge ${styleConfigs[styleType].badge_class}">${result.file_size}KB</span>
                            <div class="icon-details ${styleConfigs[styleType].details_class}">
🎨 Стиль: ${styleConfigs[styleType].description}
📱 Формат: Портрет 9:16 (768x1344)
👥 Композиция: Женщина слева, мужчина справа
🤲 Особенность: Множество рук с символами кодинга
☁️ Элементы: Облако Телеграм с рунами ИИ
                            </div>
                        </div>
                      `
                    }).join('')}
                </div>
                <div class="format-column">
                    <div class="landscape-header">🖥️ ЛАНДШАФТ 16:9</div>
                    ${formats.landscape.map(result => {
                      const config = result.config
                      const speedBadge = result.generation_time < 20 ? "⚡ Быстрое" : "🧘 Медленное"
                      
                      return `
                        <div class="icon-card ${styleConfigs[styleType].card_class}">
                            <div class="icon-title ${styleConfigs[styleType].title_class}">${styleConfigs[styleType].emoji} ${config.title}</div>
                            <img src="${path.basename(result.local_path)}" alt="${config.title}" class="icon-image landscape-image">
                            <span class="divine-badge ${styleConfigs[styleType].badge_class}">${speedBadge}</span>
                            <span class="divine-badge ${styleConfigs[styleType].badge_class}">${result.generation_time}с</span>
                            <span class="divine-badge ${styleConfigs[styleType].badge_class}">${result.file_size}KB</span>
                            <div class="icon-details ${styleConfigs[styleType].details_class}">
🎨 Стиль: ${styleConfigs[styleType].description}
🖥️ Формат: Ландшафт 16:9 (1344x768)
👥 Композиция: Женщина слева, мужчина справа
🤲 Особенность: Множество рук с символами кодинга
☁️ Элементы: Облако Телеграм с рунами ИИ
                            </div>
                        </div>
                      `
                    }).join('')}
                </div>
            </div>`
    }
  }
  
  html += `
        </div>
    </div>
</body>
</html>`

  const htmlPath = path.join(outputDir, 'mega_formats_temple.html')
  await fs.writeFile(htmlPath, html)
  console.log(`\n🏛️ Мегахрам форматов HTML создан: ${htmlPath}`)
  
  // Автоматическое открытие мегахрама
  console.log(`\n🌐 Открываем врата мегахрама форматов: ${htmlPath}`)
  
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
      console.log('✅ Врата мегахрама форматов открыты!')
    }
  })
}

// Запуск создания мега-храма форматов
createMegaDivineFormats()
  .then(results => {
    const successCount = results.filter(r => r.success).length
    if (successCount > 0) {
      console.log('\n🎉 Священный марафон мега-форматов завершён!')
      console.log(`🕉️ Создано ${successCount} божественных икон в форматах`)
      console.log('📱🖥️ Божества вайб-кодинга благословляют все форматы!')
      
      // Финальная пауза
      setTimeout(() => {
        process.exit(0)
      }, 5000)
    } else {
      console.log('\n💥 Священные силы форматов иссякли')
      process.exit(0)
    }
  })
  .catch(error => {
    console.error('💥 Мегакризис форматов:', error)
    process.exit(1)
  })
