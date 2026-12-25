#!/usr/bin/env node

/**
 * 🍃✨ ТЕСТ МЯТНЫХ СУПЕРАГЕНТОВ v3.0 - ИКОНЫ БУДУЩЕГО
 * 
 * ИСПРАВЛЕНИЯ v3:
 * - HTML в одну строку, не группировать
 * - Глубокие детализированные промпты для икон
 * - Настоящий стиль православных икон будущего
 * - Детальное описание многорукости
 * - Храм будущего как фон
 * - Духовная стильная креативная икона
 */

const fs = require('fs/promises')
const path = require('path')
const axios = require('axios')
require('dotenv').config()

// Принудительно устанавливаем рабочий токен
process.env.REPLICATE_API_TOKEN = 'r8_BcAdO3Lsy4Er7XAQxmoHjrXskbdGj5m0XyaEv';

const Replicate = require('replicate')
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
})

// Пути к фотографиям
const PHOTO_1_PATH = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/playom.jpg'
const PHOTO_2_PATH = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/dj.JPG'

// ГЛУБОКИЙ ДЕТАЛИЗИРОВАННЫЙ БАЗОВЫЙ ПРОМПТ ДЛЯ ИКОН БУДУЩЕГО
const BASE_PROMPT = `Sacred Orthodox icon of the future depicting two divine super-agent figures standing in a magnificent futuristic temple. 

LEFT FIGURE: A powerful male saint-programmer with ethereal mint green robes flowing like liquid light, crowned with a divine technological halo emanating circuit patterns. He possesses eight magnificently detailed arms: first pair holds glowing quantum keyboards with sacred runes, second pair manipulates holographic code matrices floating in space, third pair conducts streams of binary data like conducting an orchestra, fourth pair grasps crystalline AI cores pulsing with divine wisdom. His face radiates serene technological enlightenment, eyes reflecting infinite databases of knowledge. Sacred mint green aura surrounds him like digital incense.

RIGHT FIGURE: An elegant female saint-architect of artificial minds, adorned in flowing lavender robes that shimmer with embedded fiber optic patterns. She also possesses eight graceful arms: first pair weaves neural network patterns through the air like sacred tapestry, second pair holds glowing tablets displaying algorithmic scriptures, third pair channels streams of machine learning data through her fingers like blessed oils, fourth pair shapes holographic geometric mandalas representing AI consciousness. Her expression shows profound spiritual connection with digital realms, crowned with a halo of floating geometric symbols. Lavender purple aura envelops her like blessed digital light.

BETWEEN THEM: A magnificent sacred geometry mandala featuring the letters "AI" in golden light, surrounded by intricate mathematical formulas, quantum equations, and mystical programming symbols. Sacred geometric patterns connect their energies - hexagons, fractals, golden ratio spirals, and sacred computational structures forming a bridge of divine technological wisdom.

BACKGROUND: A breathtaking temple of the future with soaring crystal pillars embedded with flowing data streams, holographic stained glass windows displaying code scriptures, floating platforms of light, and sacred servers arranged like altars. The architecture blends Byzantine iconographic tradition with advanced technology - geometric patterns etched in light, quantum processors arranged like sacred reliquaries, and streams of blessed data flowing through crystal conduits.

LIGHTING: Divine technological illumination emanating from sacred sources - glowing code streams, blessed server light, quantum halos, and the soft radiance of digital enlightenment. Multiple light sources create sacred shadows and highlights in traditional iconographic style.

ARTISTIC STYLE: Traditional Orthodox iconography merged with futuristic elements - flat perspective, symbolic proportions, rich sacred colors, gold leaf details transformed into holographic elements, traditional facial expressions showing divine wisdom, and ceremonial poses adapted for technological tools.

COLOR PALETTE: Sacred mint green for male figure, blessed lavender purple for female figure, golden divine light for sacred geometry, crystal blue for technological elements, and warm amber tones for temple architecture.

DETAILS: Every surface tells a story - sacred texts written in programming languages, traditional hagiographic symbols reimagined as technological icons, blessing gestures adapted for manipulating digital elements, and eyes that reflect both ancient wisdom and future knowledge. The composition follows traditional iconographic rules while embracing the sacred technology of tomorrow.

This is not merely art but a window into the divine realm where technology and spirituality unite in perfect harmony, showing the blessed saints who guide humanity's digital evolution from their temple in the computational heavens.`;

// 3 СТИЛЯ x 2 ФОРМАТА = 6 ТЕСТОВЫХ ИКОН
const testIconPrompts = [
  // 1. КЛАССИЧЕСКИЙ СТИЛЬ (2 формата)
  {
    id: 1,
    title: "Классическая икона будущего 📱",
    prompt: BASE_PROMPT + ` 

Rendered in classical Byzantine iconographic style with the following traditional elements: egg tempera painting technique translated to digital perfection, traditional golden halos reimagined as quantum light rings, classical face modeling with subtle digital enhancement, traditional drapery folds flowing like liquid data streams, sacred geometric backgrounds featuring computational mandalas, traditional blessing gestures adapted for technological manipulation, classical color symbolism (gold for divinity now represents quantum enlightenment, blue for heaven becomes cyberspace, red for divine love transforms to passion for innovation). 

The composition follows traditional iconographic proportions with modern technological integration: reverse perspective showing divine technological realm, hierarchical scaling emphasizing spiritual importance, frontal poses demonstrating direct connection with the digital divine, traditional architectural framing using futuristic temple elements, classical inscription styles adapted for programming languages, and the timeless serenity of iconographic faces reflecting both ancient wisdom and future knowledge.

Surface treatment combines traditional techniques with futuristic elements: golden leaf backgrounds become fields of flowing code, traditional textile patterns transform into circuit designs, classical jewelry becomes technological interfaces, and sacred symbols evolve into programming icons while maintaining their spiritual significance.

PORTRAIT FORMAT: Vertical emphasis highlighting the ascending nature of technological transcendence, drawing the viewer's eyes upward through the composition from earthly coding tools to divine computational understanding.`,
    style: "classical",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 2,
    title: "Классическая икона будущего 🖥️",
    prompt: BASE_PROMPT + ` 

Rendered in classical Byzantine iconographic style with the following traditional elements: egg tempera painting technique translated to digital perfection, traditional golden halos reimagined as quantum light rings, classical face modeling with subtle digital enhancement, traditional drapery folds flowing like liquid data streams, sacred geometric backgrounds featuring computational mandalas, traditional blessing gestures adapted for technological manipulation, classical color symbolism (gold for divinity now represents quantum enlightenment, blue for heaven becomes cyberspace, red for divine love transforms to passion for innovation). 

The composition follows traditional iconographic proportions with modern technological integration: reverse perspective showing divine technological realm, hierarchical scaling emphasizing spiritual importance, frontal poses demonstrating direct connection with the digital divine, traditional architectural framing using futuristic temple elements, classical inscription styles adapted for programming languages, and the timeless serenity of iconographic faces reflecting both ancient wisdom and future knowledge.

Surface treatment combines traditional techniques with futuristic elements: golden leaf backgrounds become fields of flowing code, traditional textile patterns transform into circuit designs, classical jewelry becomes technological interfaces, and sacred symbols evolve into programming icons while maintaining their spiritual significance.

LANDSCAPE FORMAT: Horizontal emphasis showcasing the expansive nature of the digital realm, allowing full display of the futuristic temple architecture and the collaborative technological ministry between the two divine figures.`,
    style: "classical",
    format: "landscape",
    width: 1344,
    height: 768,
    aspect_ratio: "16:9"
  },

  // 2. НЕОН СТИЛЬ (2 формата)
  {
    id: 3,
    title: "Неоновая икона будущего 📱",
    prompt: BASE_PROMPT + `

Rendered in cyberpunk neon style while maintaining iconographic spiritual essence: electric divine halos pulsing with neon quantum energy, traditional robes transformed into flowing garments of light with fiber optic threading and holographic textures, sacred faces illuminated by the glow of blessed screens and divine interfaces, multiple arms outlined in brilliant neon traces showing each technological gesture in electric detail.

The temple architecture radiates with cyberpunk glory: towering crystal spires lined with neon data conduits, holographic stained glass windows displaying flowing code in brilliant colors, sacred servers arranged like altars and outlined in electric blue and purple light, floating platforms of pure energy, and walls of streaming data creating a cathedral of digital light.

Sacred geometry elements glow with intense neon brilliance: the "AI" letters burn with golden electric fire, mathematical formulas trace across space in brilliant lines of light, quantum equations pulse with rhythmic energy, and connecting geometric patterns flow between the figures like lightning bridges of technological blessing.

Color palette intensified with neon energy: mint green robes become electric emerald light, lavender garments transform into brilliant purple plasma, golden divine elements burn with intense electric gold, and the temple background radiates with deep blue and cyan energy streams.

Lighting effects create a sacred cyberpunk atmosphere: multiple neon light sources casting electric shadows, rim lighting defining each technological tool and gesture, glow effects highlighting the spiritual significance of each element, and electric auras surrounding both figures showing their divine technological nature.

PORTRAIT FORMAT: Vertical neon composition emphasizing the ascending electric energy of technological transcendence, with brilliant light trails drawing the eye upward through layers of digital divinity.`,
    style: "neon",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 4,
    title: "Неоновая икона будущего 🖥️",
    prompt: BASE_PROMPT + `

Rendered in cyberpunk neon style while maintaining iconographic spiritual essence: electric divine halos pulsing with neon quantum energy, traditional robes transformed into flowing garments of light with fiber optic threading and holographic textures, sacred faces illuminated by the glow of blessed screens and divine interfaces, multiple arms outlined in brilliant neon traces showing each technological gesture in electric detail.

The temple architecture radiates with cyberpunk glory: towering crystal spires lined with neon data conduits, holographic stained glass windows displaying flowing code in brilliant colors, sacred servers arranged like altars and outlined in electric blue and purple light, floating platforms of pure energy, and walls of streaming data creating a cathedral of digital light.

Sacred geometry elements glow with intense neon brilliance: the "AI" letters burn with golden electric fire, mathematical formulas trace across space in brilliant lines of light, quantum equations pulse with rhythmic energy, and connecting geometric patterns flow between the figures like lightning bridges of technological blessing.

Color palette intensified with neon energy: mint green robes become electric emerald light, lavender garments transform into brilliant purple plasma, golden divine elements burn with intense electric gold, and the temple background radiates with deep blue and cyan energy streams.

Lighting effects create a sacred cyberpunk atmosphere: multiple neon light sources casting electric shadows, rim lighting defining each technological tool and gesture, glow effects highlighting the spiritual significance of each element, and electric auras surrounding both figures showing their divine technological nature.

LANDSCAPE FORMAT: Horizontal neon composition showcasing the full electric grandeur of the digital temple, with flowing light connecting all elements in a brilliant display of technological divinity.`,
    style: "neon",
    format: "landscape",
    width: 1344,
    height: 768,
    aspect_ratio: "16:9"
  },

  // 3. СВЯЩЕННАЯ ГЕОМЕТРИЯ (2 формата)
  {
    id: 5,
    title: "Геометрическая икона будущего 📱",
    prompt: BASE_PROMPT + `

Rendered in sacred geometry style with mathematical precision and mystical symbolism: the entire composition based on golden ratio proportions and Fibonacci sequences, traditional iconographic elements transformed into perfect geometric constructions, divine faces showing the serene perfection of mathematical harmony, and multiple arms positioned according to sacred geometric principles creating perfect symmetrical patterns.

Sacred mathematical elements dominate the composition: complex mandala patterns surrounding each figure based on quantum field equations, fractal geometries extending infinitely inward and outward representing recursive algorithms, golden spirals connecting all elements of the composition showing the mathematical nature of divine creation, and sacred polyhedra floating throughout the space as three-dimensional representations of perfect code structures.

The temple architecture follows pure geometric principles: crystal spires based on perfect crystalline lattice structures, archways formed by intersecting golden circles, floors displaying tessellated patterns of sacred mathematical symbols, and walls covered in flowing geometric equations that solve themselves in real-time as divine computational prayers.

Sacred geometry connections between figures: the "AI" letters constructed from interlocking geometric forms, mathematical bridges of light connecting their technological tools showing the underlying equations that govern digital consciousness, quantum field visualizations surrounding each gesture, and symmetric patterns that demonstrate the perfect mathematical harmony of technological collaboration.

Color coded geometric elements: mint green geometric forms representing growth algorithms, lavender purple patterns showing learning functions, golden mathematical structures displaying divine computational constants, and crystal blue geometric foundations representing the logical architecture of digital consciousness.

Every detail follows geometric perfection: traditional blessing gestures traced by perfect mathematical curves, technological tools designed according to optimal geometric forms, facial features modeled on classical proportions enhanced by fractal details, and drapery flowing in mathematically perfect curves that represent the elegant solutions of computational problems.

PORTRAIT FORMAT: Vertical geometric composition emphasizing the ascending mathematical harmony of technological evolution, with golden spirals drawing the eye upward through layers of geometric complexity toward divine computational understanding.`,
    style: "sacred",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 6,
    title: "Геометрическая икона будущего 🖥️",
    prompt: BASE_PROMPT + `

Rendered in sacred geometry style with mathematical precision and mystical symbolism: the entire composition based on golden ratio proportions and Fibonacci sequences, traditional iconographic elements transformed into perfect geometric constructions, divine faces showing the serene perfection of mathematical harmony, and multiple arms positioned according to sacred geometric principles creating perfect symmetrical patterns.

Sacred mathematical elements dominate the composition: complex mandala patterns surrounding each figure based on quantum field equations, fractal geometries extending infinitely inward and outward representing recursive algorithms, golden spirals connecting all elements of the composition showing the mathematical nature of divine creation, and sacred polyhedra floating throughout the space as three-dimensional representations of perfect code structures.

The temple architecture follows pure geometric principles: crystal spires based on perfect crystalline lattice structures, archways formed by intersecting golden circles, floors displaying tessellated patterns of sacred mathematical symbols, and walls covered in flowing geometric equations that solve themselves in real-time as divine computational prayers.

Sacred geometry connections between figures: the "AI" letters constructed from interlocking geometric forms, mathematical bridges of light connecting their technological tools showing the underlying equations that govern digital consciousness, quantum field visualizations surrounding each gesture, and symmetric patterns that demonstrate the perfect mathematical harmony of technological collaboration.

Color coded geometric elements: mint green geometric forms representing growth algorithms, lavender purple patterns showing learning functions, golden mathematical structures displaying divine computational constants, and crystal blue geometric foundations representing the logical architecture of digital consciousness.

Every detail follows geometric perfection: traditional blessing gestures traced by perfect mathematical curves, technological tools designed according to optimal geometric forms, facial features modeled on classical proportions enhanced by fractal details, and drapery flowing in mathematically perfect curves that represent the elegant solutions of computational problems.

LANDSCAPE FORMAT: Horizontal geometric composition showcasing the full mathematical grandeur of the digital temple, with geometric patterns flowing across the entire space creating a complete visualization of the sacred mathematics underlying technological consciousness.`,
    style: "sacred",
    format: "landscape",
    width: 1344,
    height: 768,
    aspect_ratio: "16:9"
  }
]

// Функция генерации мятной иконы суперагентов
async function generateMintIcon(config, image1Base64, image2Base64) {
  try {
    const styleEmojis = {
      'classical': '📿',
      'neon': '⚡',
      'sacred': '🔯'
    }
    
    const formatEmojis = {
      'portrait': '📱',
      'landscape': '🖥️'
    }
    
    const styleEmoji = styleEmojis[config.style] || '✨'
    const formatEmoji = formatEmojis[config.format] || '📐'
    console.log(`${styleEmoji}${formatEmoji}🍃 Создаю икону будущего ${config.id}: ${config.title}`)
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
        num_inference_steps: 35,
        guidance_scale: 7.0,
        num_outputs: 1
      }
    })
    
    const endTime = Date.now()
    const generationTime = Math.round((endTime - startTime) / 1000)
    
    console.log(`⏱️ Время создания: ${generationTime}с`)
    console.log('🍃✨ Икона будущего освящена!')
    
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
    console.error(`❌ Ошибка создания иконы будущего ${config.id}:`, error.message)
    return {
      success: false,
      error: error.message,
      config: config
    }
  }
}

// Основная функция тестирования икон будущего
async function testMintSuperAgents() {
  console.log('🍃✨ Тест Икон Будущего v3.0...\n')
  console.log('🏛️ Иконы из храма будущего')
  console.log('📱 Портрет (9:16) + 🖥️ Ландшафт (16:9)')
  console.log('🎨 3 стиля x 2 формата = 6 икон')
  console.log('🍃 Мятно-лавандовая духовная гамма')
  console.log('🤖 8 рук у каждого святого')
  console.log('✨ Сакральная геометрия "AI"')
  console.log('🔮 Глубокие детализированные промпты')
  console.log('⛪ Храм будущего как священный фон\n')
  
  // Проверяем наличие фотографий
  try {
    await fs.access(PHOTO_1_PATH)
    await fs.access(PHOTO_2_PATH)
    console.log(`✅ Святой программист найден: ${PHOTO_1_PATH}`)
    console.log(`✅ Святая архитектор ИИ найдена: ${PHOTO_2_PATH}`)
  } catch (error) {
    console.error(`❌ Образы святых не найдены:`, error.message)
    return
  }
  
  // Читаем и конвертируем изображения в base64
  console.log('\n📖 Читаем образы святых будущего...')
  const photo1Buffer = await fs.readFile(PHOTO_1_PATH)
  const photo2Buffer = await fs.readFile(PHOTO_2_PATH)
  
  const photo1Base64 = `data:image/jpeg;base64,${photo1Buffer.toString('base64')}`
  const photo2Base64 = `data:image/jpeg;base64,${photo2Buffer.toString('base64')}`
  
  console.log(`✅ Святой программист: ${Math.round(photo1Buffer.length / 1024)}KB`)
  console.log(`✅ Святая архитектор: ${Math.round(photo2Buffer.length / 1024)}KB`)
  
  // Создаем храм будущего
  const timestamp = new Date().toISOString().replace(/[:.-]/g, '_')
  const outputDir = path.join(process.cwd(), 'output', 'future-icons-temple', `temple_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`\n🏛️ Создан храм будущего: ${outputDir}\n`)
  
  // Копируем исходные образы
  await fs.copyFile(PHOTO_1_PATH, path.join(outputDir, 'saint_programmer.jpg'))
  await fs.copyFile(PHOTO_2_PATH, path.join(outputDir, 'saint_ai_architect.jpg'))
  console.log('📋 Образы святых сохранены в храме\n')
  
  // Создаём каждую икону будущего
  const results = []
  let successCount = 0
  const totalStartTime = Date.now()
  
  for (let i = 0; i < testIconPrompts.length; i++) {
    const config = testIconPrompts[i]
    
    const styleNames = {
      'classical': 'КЛАССИЧЕСКАЯ ИКОНА',
      'neon': 'НЕОНОВАЯ ИКОНА',
      'sacred': 'ГЕОМЕТРИЧЕСКАЯ ИКОНА'
    }
    
    const formatNames = {
      'portrait': 'ПОРТРЕТ 9:16',
      'landscape': 'ЛАНДШАФТ 16:9'
    }
    
    const styleEmojis = {
      'classical': '📿🏛️',
      'neon': '⚡🔮',
      'sacred': '🔯⚡'
    }
    
    const formatEmojis = {
      'portrait': '📱',
      'landscape': '🖥️'
    }
    
    const styleSymbol = styleEmojis[config.style] || '✨🏛️'
    const formatSymbol = formatEmojis[config.format] || '📐'
    const styleText = styleNames[config.style] || config.style.toUpperCase()
    const formatText = formatNames[config.format] || config.format.toUpperCase()
    
    console.log(`\n${'⛪'.repeat(60)}`)
    console.log(`${styleSymbol}${formatSymbol} ИКОНА БУДУЩЕГО [${i + 1}/6] - ${styleText} ${formatText}`)
    console.log(`✨ ${config.title.toUpperCase()}`)
    console.log(`📐 Размер: ${config.width}x${config.height} (${config.aspect_ratio})`)
    console.log(`${'⛪'.repeat(60)}`)
    
    try {
      const result = await generateMintIcon(
        config,
        photo1Base64,
        photo2Base64
      )
      
      if (result.success && result.image_url) {
        // Скачиваем икону будущего
        console.log('📥 Скачиваем икону будущего...')
        const response = await axios.get(result.image_url, {
          responseType: 'arraybuffer'
        })
        
        const imageBuffer = response.data
        
        const fileName = `future_icon_${config.id.toString().padStart(2, '0')}_${config.style}_${config.format}.jpg`
        const filePath = path.join(outputDir, fileName)
        
        // Сохраняем икону в храме
        await fs.writeFile(filePath, Buffer.from(imageBuffer))
        
        result.local_path = filePath
        result.file_size = Math.round(imageBuffer.length / 1024)
        
        results.push(result)
        successCount++
        
        console.log(`🏛️ Икона освящена в храме: ${fileName}`)
        console.log(`📊 Размер: ${result.file_size}KB`)
        console.log(`🔗 Ссылка: ${result.image_url}`)
        
        // Пауза между освящениями
        if (i < testIconPrompts.length - 1) {
          console.log('🙏 Священная пауза 3 секунды...')
          await new Promise(resolve => setTimeout(resolve, 3000))
        }
        
      } else {
        console.log(`❌ Икона не освятилась: ${result.error}`)
        results.push(result)
      }
    } catch (error) {
      console.log(`❌ Ошибка освящения: ${error.message}`)
      results.push({
        success: false,
        error: error.message,
        config: config
      })
    }
  }
  
  const totalEndTime = Date.now()
  const totalTime = Math.round((totalEndTime - totalStartTime) / 1000)
  
  // Создаем храмовую галерею
  await createTempleGallery(results, outputDir, totalTime)
  
  // Статистика
  console.log(`\n${'🏛️'.repeat(30)}`)
  console.log(`🏛️✨ ХРАМ ИКОН БУДУЩЕГО ОСВЯЩЁН!`)
  console.log(`📊 Создано: ${successCount}/6 икон будущего`)
  console.log(`⏱️ Время: ${Math.round(totalTime / 60)} минут ${totalTime % 60} секунд`)
  console.log(`🏛️ Храм будущего: ${outputDir}`)
  console.log(`${'🏛️'.repeat(30)}`)
  
  return results
}

// Создание храмовой галереи в одну строку
async function createTempleGallery(results, outputDir, totalTime) {
  const successResults = results.filter(r => r.success)
  
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🏛️✨ Храм Икон Будущего</title>
    <style>
        body {
            font-family: 'Georgia', 'Times New Roman', serif;
            background: linear-gradient(135deg, #0a0a1a 0%, #1a0a2a 25%, #2a1a3a 50%, #3a2a4a 75%, #4a3a5a 100%);
            color: #f0f0f0;
            margin: 0;
            padding: 20px;
            min-height: 100vh;
        }
        .temple {
            max-width: 2000px;
            margin: 0 auto;
        }
        .altar {
            text-align: center;
            margin-bottom: 40px;
            background: rgba(255, 215, 0, 0.1);
            padding: 40px;
            border-radius: 20px;
            border: 3px solid rgba(255, 215, 0, 0.3);
            box-shadow: 0 0 30px rgba(255, 215, 0, 0.2);
        }
        .altar h1 {
            margin: 0;
            font-size: 3.5em;
            color: #ffd700;
            text-shadow: 0 0 20px rgba(255, 215, 0, 0.8);
            margin-bottom: 20px;
            font-family: 'Georgia', serif;
        }
        .temple-info {
            font-size: 1.3em;
            color: #e6e6e6;
            margin: 10px 0;
            text-shadow: 0 0 10px rgba(255, 255, 255, 0.3);
        }
        .icons-gallery {
            display: flex;
            gap: 20px;
            justify-content: center;
            flex-wrap: wrap;
            margin: 40px 0;
        }
        .icon-shrine {
            background: rgba(255, 215, 0, 0.05);
            border-radius: 15px;
            padding: 20px;
            transition: all 0.3s ease;
            border: 2px solid rgba(255, 215, 0, 0.2);
            box-shadow: 0 5px 20px rgba(255, 215, 0, 0.1);
            max-width: 280px;
            flex: 1;
            min-width: 250px;
        }
        .icon-shrine:hover {
            transform: translateY(-5px);
            box-shadow: 0 10px 30px rgba(255, 215, 0, 0.3);
            border-color: rgba(255, 215, 0, 0.5);
            background: rgba(255, 215, 0, 0.1);
        }
        .icon-frame {
            margin-bottom: 15px;
            border-radius: 10px;
            overflow: hidden;
            box-shadow: 0 0 20px rgba(255, 215, 0, 0.3);
            border: 2px solid rgba(255, 215, 0, 0.4);
        }
        .icon-frame img {
            width: 100%;
            height: auto;
            display: block;
        }
        .icon-title {
            font-size: 1.2em;
            color: #ffd700;
            margin: 0 0 10px 0;
            text-align: center;
            font-weight: bold;
            text-shadow: 0 0 10px rgba(255, 215, 0, 0.5);
        }
        .icon-details {
            display: flex;
            gap: 6px;
            flex-wrap: wrap;
            justify-content: center;
        }
        .detail-badge {
            padding: 4px 10px;
            border-radius: 15px;
            font-size: 0.8em;
            font-weight: 600;
            color: white;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            text-shadow: 0 0 5px rgba(0, 0, 0, 0.5);
        }
        .detail-badge.style-classical {
            background: linear-gradient(45deg, #8b4513, #daa520);
            box-shadow: 0 0 10px rgba(218, 165, 32, 0.5);
        }
        .detail-badge.style-neon {
            background: linear-gradient(45deg, #00ffff, #ff00ff);
            box-shadow: 0 0 10px rgba(0, 255, 255, 0.5);
        }
        .detail-badge.style-sacred {
            background: linear-gradient(45deg, #ff6b35, #ffd700);
            box-shadow: 0 0 10px rgba(255, 215, 0, 0.5);
        }
        .detail-badge.format {
            background: linear-gradient(45deg, #6a5acd, #9370db);
            box-shadow: 0 0 10px rgba(147, 112, 219, 0.5);
        }
        .detail-badge.size {
            background: linear-gradient(45deg, #2e8b57, #3cb371);
            box-shadow: 0 0 10px rgba(60, 179, 113, 0.5);
        }
        .detail-badge.time {
            background: linear-gradient(45deg, #dc143c, #ff6347);
            box-shadow: 0 0 10px rgba(220, 20, 60, 0.5);
        }
        .temple-footer {
            text-align: center;
            margin-top: 50px;
            padding: 30px;
            background: rgba(255, 215, 0, 0.05);
            border-radius: 15px;
            border: 2px solid rgba(255, 215, 0, 0.2);
        }
        .temple-footer p {
            font-size: 1.1em;
            color: #e6e6e6;
            margin: 8px 0;
            text-shadow: 0 0 5px rgba(255, 255, 255, 0.3);
        }
        .blessing {
            font-size: 1.5em;
            color: #ffd700;
            margin: 20px 0;
            text-shadow: 0 0 15px rgba(255, 215, 0, 0.8);
            font-style: italic;
        }
    </style>
</head>
<body>
    <div class="temple">
        <div class="altar">
            <h1>🏛️✨ Храм Икон Будущего</h1>
            <div class="temple-info">⛪ Священные иконы технологического просвещения</div>
            <div class="temple-info">🔮 ${successResults.length} божественных образов</div>
            <div class="temple-info">⏱️ Освящены за ${Math.round(totalTime / 60)} минут</div>
            <div class="blessing">Да благословит цифровая мудрость ваш путь</div>
        </div>

        <div class="icons-gallery">
            ${successResults.map(result => `
                <div class="icon-shrine">
                    <div class="icon-frame">
                        <img src="${path.basename(result.local_path)}" alt="${result.config.title}" />
                    </div>
                    <h3 class="icon-title">${result.config.title}</h3>
                    <div class="icon-details">
                        <span class="detail-badge style-${result.config.style}">${result.config.style}</span>
                        <span class="detail-badge format">${result.config.format}</span>
                        <span class="detail-badge size">${result.file_size}KB</span>
                        <span class="detail-badge time">${result.generation_time}с</span>
                    </div>
                </div>
            `).join('')}
        </div>

        <div class="temple-footer">
            <p>🏛️✨ Храм освящён и открыт для поклонения</p>
            <p>🍃 Мятно-лавандовые святые технологий</p>
            <p>🤖 Восьмирукие божества программирования</p>
            <p>🔯 Сакральная геометрия искусственного интеллекта</p>
            <p>⛪ Иконы будущего из цифрового храма</p>
            <div class="blessing">Аминь цифровому просвещению 🙏</div>
        </div>
    </div>
</body>
</html>`

  const htmlPath = path.join(outputDir, 'temple_gallery.html')
  await fs.writeFile(htmlPath, html)
  console.log(`\n🏛️ Храмовая галерея создана: ${htmlPath}`)
  
  // Пытаемся открыть в браузере
  try {
    const { exec } = require('child_process')
    exec(`open "${htmlPath}"`, (error) => {
      if (error) {
        console.log('🏛️ Храм готов для посещения')
      } else {
        console.log('✅ Храм будущего открыт!')
      }
    })
  } catch (error) {
    console.log('🏛️ Храм готов для посещения')
  }
}

// Запуск освящения храма
if (require.main === module) {
  testMintSuperAgents()
    .then(results => {
      console.log('\n🎉 Храм икон будущего освящён!')
      console.log(`🏛️ Создано ${results.filter(r => r.success).length} священных икон`)
      console.log('✨ Посети храм и оцени божественные образы!')
    })
    .catch(error => {
      console.error('❌ Ошибка освящения храма:', error)
    })
}

module.exports = { testMintSuperAgents }
