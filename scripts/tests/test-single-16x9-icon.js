#!/usr/bin/env node

/**
 * 🎬 ТЕСТ ОДНОЙ КИНЕМАТОГРАФИЧЕСКОЙ ИКОНЫ 16:9
 * 
 * НА ОСНОВЕ УСПЕШНОГО ПАТТЕРНА test-mint-superagents-v3.js
 * - Проверенная модель flux-kontext-apps/multi-image-kontext-max
 * - Корректные параметры
 * - Правильная передача изображений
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

// ТЕСТОВЫЙ ПРОМПТ ДЛЯ 16:9 ИКОНЫ
const TEST_PROMPT = `Cinematic widescreen religious icon in 16:9 format depicting two divine DJ saint figures in a magnificent futuristic temple, professional studio lighting, 8K photorealistic quality.

LEFT FIGURE - FEMALE DJ SAINT: Sacred feminine figure with flowing white head covering (white veil, white headscarf) and robes, gentle divine expression, emanating soft luminescence, eight graceful arms each holding different vibe-coding symbols (sacred geometry, quantum particles, DNA helixes, musical notes, digital code, energy orbs, crystalline structures, light beams). Looking FORWARD at viewer with serene technological enlightenment.

RIGHT FIGURE - MALE DJ SAINT: Sacred masculine figure with professional DJ headphones (never bald), modern spiritual robes, serene expression, emanating technological aura, eight powerful arms each holding different vibe-coding symbols (turntables, audio waveforms, neural networks, holographic displays, quantum circuits, energy matrices, sonic frequencies, digital interfaces). Looking FORWARD at viewer with divine wisdom.

CENTER: Magnificent AI sacred geometry tree connecting both figures - quantum neural pathways, fractal branches with glowing nodes, data streams flowing as light, sacred mathematical patterns, digital mandalas, holographic "AI" symbol.

COMPOSITION: Wide cinematic frame 16:9 aspect ratio, figures positioned at golden ratio points, center space for the AI tree, dramatic depth of field, professional color grading.

COLOR PALETTE: Cool harmonious tones - mint green, Tiffany blue, soft cyan, pearl white, silver chrome, subtle holographic iridescence.

LIGHTING: Studio-quality three-point lighting, rim lighting on figures, volumetric light rays, cinematic atmosphere.

QUALITY: 8K resolution, hyperrealistic textures, professional post-production, gallery-worthy composition.

Rendered in HOLOGRAPHIC CINEMATIC STYLE: translucent holographic layers, flowing data streams, rainbow refractions, quantum interference patterns creating ethereal depth. Wide cinematic 16:9 format.`

// Функция генерации тестовой иконы
async function generateTestIcon(image1Base64, image2Base64) {
  try {
    console.log('🎬 Создаю ТЕСТОВУЮ кинематографическую икону 16:9...')
    console.log('📐 Формат: 16:9 (1344x768)')
    
    const startTime = Date.now()
    
    // Используем Multi-Image Kontext Max для сохранения лиц
    const output = await replicate.run("flux-kontext-apps/multi-image-kontext-max", {
      input: {
        prompt: TEST_PROMPT,
        input_image_1: image1Base64,
        input_image_2: image2Base64,
        width: 1344,
        height: 768,
        aspect_ratio: "16:9",
        num_inference_steps: 35,
        guidance_scale: 7.0,
        num_outputs: 1
      }
    })
    
    const endTime = Date.now()
    const generationTime = Math.round((endTime - startTime) / 1000)
    
    console.log(`⏱️ Время создания: ${generationTime}с`)
    console.log('🎬✨ ТЕСТОВАЯ икона 16:9 создана!')
    
    if (Array.isArray(output) && output.length > 0) {
      return { 
        success: true, 
        image_url: output[0],
        generation_time: generationTime
      }
    } else if (typeof output === 'string') {
      return { 
        success: true, 
        image_url: output,
        generation_time: generationTime
      }
    } else {
      throw new Error('Неожиданный формат ответа от API')
    }
    
  } catch (error) {
    console.error(`❌ Ошибка создания ТЕСТОВОЙ иконы:`, error.message)
    return {
      success: false,
      error: error.message
    }
  }
}

// Основная функция теста
async function runTest() {
  console.log('🎬 ТЕСТ ОДНОЙ КИНЕМАТОГРАФИЧЕСКОЙ ИКОНЫ 16:9 🎬')
  console.log('═'.repeat(60))
  
  // Проверяем наличие референсных изображений
  try {
    await fs.access(PHOTO_1_PATH)
    await fs.access(PHOTO_2_PATH)
    console.log('✅ Найдены священные изображения')
  } catch (error) {
    console.error('❌ Не найдены референсные изображения')
    console.error('Проверьте пути:', PHOTO_1_PATH, PHOTO_2_PATH)
    process.exit(1)
  }
  
  // Читаем и конвертируем изображения в base64
  console.log('\n📆 Читаем священные изображения...')
  const photo1Buffer = await fs.readFile(PHOTO_1_PATH)
  const photo2Buffer = await fs.readFile(PHOTO_2_PATH)
  
  const photo1Base64 = `data:image/jpeg;base64,${photo1Buffer.toString('base64')}`
  const photo2Base64 = `data:image/jpeg;base64,${photo2Buffer.toString('base64')}`
  
  console.log(`✅ Богиня: ${Math.round(photo1Buffer.length / 1024)}KB`)
  console.log(`✅ Бог: ${Math.round(photo2Buffer.length / 1024)}KB`)

  // Создаем папку для вывода
  const timestamp = new Date().toISOString().replace(/[:.]/g, '_')
  const outputDir = path.join(process.cwd(), 'output', 'test-16x9-icon', `test_${timestamp}`)
  
  try {
    await fs.mkdir(outputDir, { recursive: true })
    console.log(`📁 Создана папка: ${outputDir}`)
  } catch (error) {
    console.error('❌ Ошибка создания папки:', error.message)
    process.exit(1)
  }

  console.log('\n🚀 Начинаю генерацию ТЕСТОВОЙ иконы...')
  
  // Генерируем тестовую икону
  const result = await generateTestIcon(photo1Base64, photo2Base64)
  
  if (result.success) {
    // Скачиваем изображение
    console.log('📥 Скачиваем тестовую икону...')
    try {
      const response = await axios.get(result.image_url, { responseType: 'arraybuffer' })
      const filename = `test_cinematic_16x9_icon.jpg`
      const filepath = path.join(outputDir, filename)
      
      await fs.writeFile(filepath, response.data)
      console.log(`✅ Сохранена: ${filename}`)
      
      // Создаем простую HTML страницу
      const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🎬 Тест кинематографической иконы 16:9</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background: #0a0a0a; color: #fff; text-align: center; }
        .container { max-width: 1400px; margin: 0 auto; }
        .header { margin-bottom: 40px; }
        .header h1 { color: #00ffff; font-size: 2.5em; margin: 0; }
        .icon-container { background: rgba(255,255,255,0.1); border-radius: 15px; padding: 20px; }
        .icon-image { width: 100%; height: auto; border-radius: 10px; max-width: 1344px; }
        .info { margin-top: 20px; color: #ccc; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🎬 Тест кинематографической иконы 16:9</h1>
            <p>Проверка работоспособности генерации в широкоэкранном формате</p>
        </div>
        
        <div class="icon-container">
            <img src="${filename}" alt="Тестовая икона 16:9" class="icon-image">
            <div class="info">
                <p><strong>Формат:</strong> 16:9 (1344x768)</p>
                <p><strong>Стиль:</strong> Голографический кинематографический</p>
                <p><strong>Время генерации:</strong> ${result.generation_time}с</p>
                <p><strong>Создано:</strong> ${new Date().toLocaleString('ru-RU')}</p>
            </div>
        </div>
    </div>
</body>
</html>`

      const htmlPath = path.join(outputDir, 'test.html')
      await fs.writeFile(htmlPath, html)
      console.log(`📄 HTML создан: ${htmlPath}`)
      
      // Открываем в браузере
      try {
        const { exec } = require('child_process')
        exec(`open "${htmlPath}"`)
        console.log('🌐 Тест открыт в браузере!')
      } catch (error) {
        console.log(`💻 Откройте тест вручную: ${htmlPath}`)
      }
      
      console.log('\n🎉 ТЕСТ УСПЕШНО ЗАВЕРШЕН!')
      console.log('═'.repeat(60))
      console.log(`📁 Папка: ${outputDir}`)
      console.log(`🌐 Тест: ${htmlPath}`)
      console.log('✅ Скрипт работает корректно!')
      
    } catch (error) {
      console.error('❌ Ошибка скачивания:', error.message)
    }
  } else {
    console.error('❌ ТЕСТ ПРОВАЛЕН:', result.error)
    process.exit(1)
  }
}

// Запускаем тест
runTest().catch(error => {
  console.error('💥 Критическая ошибка теста:', error)
  process.exit(1)
})
