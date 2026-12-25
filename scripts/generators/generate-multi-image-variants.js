#!/usr/bin/env node

/**
 * 🎨🔮 ГЕНЕРАТОР МУЛЬТИ-ИЗОБРАЖЕНИЙ С ЛОГОТИПОМ
 * 
 * Объединяем 999.png + vertical_02_portrait.jpg + логотип 
 * через FLUX Kontext Max в разных стилях
 */

const fs = require('fs/promises')
const path = require('path')
const axios = require('axios')
require('dotenv').config()

// Принудительно устанавливаем рабочий токен
process.env.REPLICATE_API_TOKEN = 'r8_BcAdO3Lsy4Er7XAQxmoHjrXskbdGj5m0XyaEv';
process.env.REPLICATE_USERNAME = 'ghashtag';

// Импорт Replicate
const Replicate = require('replicate')
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
})

// Пути к изображениям
const IMAGE_999_PATH = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/999.png'
const PORTRAIT_PATH = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/vertical_02_portrait.jpg'

// Функция для кодирования изображения в base64
async function encodeImageToBase64(imagePath) {
  try {
    const imageBuffer = await fs.readFile(imagePath)
    const base64String = imageBuffer.toString('base64')
    const mimeType = imagePath.includes('.png') ? 'image/png' : 'image/jpeg'
    return `data:${mimeType};base64,${base64String}`
  } catch (error) {
    console.error(`❌ Ошибка чтения файла ${imagePath}:`, error.message)
    throw error
  }
}

// Функция для скачивания и сохранения изображения
async function downloadAndSaveImage(imageUrl, filename, outputDir) {
  try {
    console.log(`📥 Скачиваем: ${filename}...`)
    const response = await axios.get(imageUrl, { responseType: 'arraybuffer' })
    const filepath = path.join(outputDir, filename)
    await fs.writeFile(filepath, Buffer.from(response.data))
    const stats = await fs.stat(filepath)
    const fileSizeKB = Math.round(stats.size / 1024)
    console.log(`✅ Сохранено: ${filename} (${fileSizeKB}KB)`)
    return { filepath, filename, file_size: fileSizeKB }
  } catch (error) {
    console.error(`❌ Ошибка скачивания ${filename}:`, error.message)
    throw error
  }
}

// Конфигурации для правильного наложения логотипа на портрет
const variantConfigs = [
  {
    id: 1,
    name: "Маленький золотой логотип в углу",
    prompt: "Add small 999 logo from second image in the top right corner of portrait, logo should be small size about 10% of image height, golden glow effect, semi-transparent, keep portrait as main focus",
    aspect_ratio: "9:16"
  },
  {
    id: 2,
    name: "Мини золотое свечение",
    prompt: "Place tiny 999 logo from second image as small watermark on portrait, maximum 15% of image size, golden divine glow, semi-transparent overlay, positioned in upper area without covering face",
    aspect_ratio: "9:16"
  },
  {
    id: 3,
    name: "Деликатный золотой штамп",
    prompt: "Add subtle small 999 logo from second image as delicate golden stamp on portrait corner, very small size, ethereal golden transparency, like a divine signature mark",
    aspect_ratio: "9:16"
  },
  {
    id: 4,
    name: "Мягкое золотое клеймо",
    prompt: "Overlay compact 999 logo from second image as soft golden seal, small watermark size, sacred golden light with 50% transparency, positioned tastefully without dominating the portrait",
    aspect_ratio: "9:16"
  },
  {
    id: 5,
    name: "Небесная золотая метка",
    prompt: "Place miniature 999 logo from second image with heavenly golden aura, very small divine mark, translucent golden energy, like a blessed signature in the corner",
    aspect_ratio: "9:16"
  },
  {
    id: 6,
    name: "Изящный золотой знак",
    prompt: "Add elegant small 999 logo from second image as refined golden symbol, compact size watermark, mystical golden transparency, sophisticated placement preserving portrait beauty",
    aspect_ratio: "9:16"
  },
  {
    id: 7,
    name: "Святая золотая эмблема",
    prompt: "Imprint small sacred 999 logo from second image as holy golden emblem, miniature size with divine radiance, semi-transparent blessed mark, Orthodox icon style but subtle",
    aspect_ratio: "9:16"
  },
  {
    id: 8,
    name: "Тонкий золотой водяной знак",
    prompt: "Blend tiny 999 logo from second image as subtle golden watermark, minimal size with ethereal glow, 70% transparency, divine light effect without overwhelming the portrait",
    aspect_ratio: "9:16"
  },
  {
    id: 9,
    name: "Нежное золотое касание",
    prompt: "Add gentle small 999 logo from second image with soft golden touch, petite watermark size, luminous transparency, like a divine blessing mark in the corner",
    aspect_ratio: "9:16"
  },
  {
    id: 10,
    name: "Искрящаяся золотая подпись",
    prompt: "Place sparkling small 999 logo from second image as glowing golden signature, compact elegant size, radiant semi-transparency, positioned as divine artist mark",
    aspect_ratio: "9:16"
  },
  {
    id: 11,
    name: "Сияющий мини-символ",
    prompt: "Overlay shining miniature 999 logo from second image, very small golden symbol with sacred luminescence, transparent divine seal, tasteful corner placement",
    aspect_ratio: "9:16"
  },
  {
    id: 12,
    name: "Золотая капля света",
    prompt: "Add small 999 logo from second image like a drop of golden light, tiny size with ethereal glow, semi-transparent divine essence, floating delicately on portrait",
    aspect_ratio: "9:16"
  },
  {
    id: 13,
    name: "Благословенная мини-печать",
    prompt: "Imprint blessed small 999 logo from second image as miniature golden seal, sacred tiny mark with holy radiance, translucent divine stamp in upper corner",
    aspect_ratio: "9:16"
  },
  {
    id: 14,
    name: "Золотистый нимб-логотип",
    prompt: "Place small 999 logo from second image with halo-like golden effect, compact nimbus size, semi-transparent sacred glow, positioned above without dominating",
    aspect_ratio: "9:16"
  },
  {
    id: 15,
    name: "Элегантная золотая монограмма",
    prompt: "Add elegant small 999 logo from second image as golden monogram, refined miniature size, luminous transparency with divine elegance, sophisticated watermark",
    aspect_ratio: "9:16"
  },
  {
    id: 16,
    name: "Мерцающий золотой значок",
    prompt: "Overlay shimmering small 999 logo from second image as golden badge, petite glowing mark, ethereal semi-transparency, like a divine quality seal",
    aspect_ratio: "9:16"
  },
  {
    id: 17,
    name: "Лучистая золотая эмблема",
    prompt: "Place radiant small 999 logo from second image with golden ray effect, miniature emblem size, translucent divine light rays, corner position with subtle presence",
    aspect_ratio: "9:16"
  },
  {
    id: 18,
    name: "Золотое божественное тавро",
    prompt: "Add small 999 logo from second image as divine golden brand, compact sacred mark, semi-transparent blessed seal, traditional icon style but miniature",
    aspect_ratio: "9:16"
  },
  {
    id: 19,
    name: "Светящийся мини-амулет",
    prompt: "Imprint glowing small 999 logo from second image as miniature golden amulet, tiny protective symbol, ethereal transparency with sacred light, charm-like placement",
    aspect_ratio: "9:16"
  },
  {
    id: 20,
    name: "Золотая звездная метка",
    prompt: "Place small 999 logo from second image with starlight golden effect, tiny celestial mark, semi-transparent divine sparkle, positioned like a guiding star",
    aspect_ratio: "9:16"
  }
]

// Основная функция генерации
async function generateMultiImageVariants() {
  console.log('🎨 Начинаем генерацию мульти-изображений с логотипом...')
  
  // Создаем папку для результатов
  const timestamp = new Date().toISOString().replace(/[:.]/g, '_')
  const outputDir = path.join(__dirname, 'output', 'multi-image-variants', `variants_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  // Кодируем изображения в base64
  console.log('📸 Подготавливаем изображения...')
  const image999Base64 = await encodeImageToBase64(IMAGE_999_PATH)
  const portraitBase64 = await encodeImageToBase64(PORTRAIT_PATH)
  
  console.log('✅ Изображения закодированы в base64')
  
  const results = []
  
  for (let i = 0; i < variantConfigs.length; i++) {
    const config = variantConfigs[i]
    console.log(`\n🎭 [${i + 1}/${variantConfigs.length}] Генерируем: ${config.name}`)
    console.log(`📝 Промпт: ${config.prompt}`)
    console.log(`⚙️ Формат: ${config.aspect_ratio}`)
    
    try {
      const startTime = Date.now()
      
      const output = await replicate.run("flux-kontext-apps/multi-image-kontext-max", {
        input: {
          prompt: config.prompt,
          input_image_1: portraitBase64,  // Портрет - основа
          input_image_2: image999Base64,   // Логотип - добавляем
          aspect_ratio: config.aspect_ratio
        }
      })
      
      const endTime = Date.now()
      const generationTime = Math.round((endTime - startTime) / 1000)
      
      if (output && (Array.isArray(output) ? output[0] : output)) {
        const imageUrl = Array.isArray(output) ? output[0] : output
        const filename = `variant_${config.id.toString().padStart(2, '0')}_${config.name.replace(/[^a-zA-Zа-яА-Я0-9]/g, '_')}.jpg`
        
        const savedFile = await downloadAndSaveImage(imageUrl, filename, outputDir)
        
        results.push({
          success: true,
          config: config,
          image_url: imageUrl,
          local_path: savedFile.filepath,
          filename: savedFile.filename,
          file_size: savedFile.file_size,
          generation_time: generationTime
        })
        
        console.log(`⏱️ Время генерации: ${generationTime}с`)
        console.log(`✅ Вариант ${config.id} успешно создан`)
      } else {
        throw new Error('Пустой ответ от API')
      }
      
    } catch (error) {
      console.error(`❌ Ошибка генерации варианта ${config.id}:`, error.message)
      results.push({
        success: false,
        config: config,
        error: error.message
      })
    }
    
    // Пауза между запросами
    if (i < variantConfigs.length - 1) {
      console.log('⏳ Пауза 3 секунды...')
      await new Promise(resolve => setTimeout(resolve, 3000))
    }
  }
  
  // Создаем HTML галерею
  await createVariantsGallery(results, outputDir)
  
  // Копируем оригинальные изображения для референса
  await copyOriginalImages(outputDir)
  
  return results
}

// Функция создания HTML галереи
async function createVariantsGallery(results, outputDir) {
  console.log('\n🎨 Создаем HTML галерею вариантов...')
  
  const successResults = results.filter(r => r.success)
  const failedResults = results.filter(r => !r.success)
  
  const totalTime = successResults.reduce((sum, r) => sum + r.generation_time, 0)
  const avgTime = successResults.length > 0 ? Math.round(totalTime / successResults.length) : 0
  
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🎨 Галерея Мульти-Вариантов</title>
    <style>
        body {
            font-family: 'Arial', sans-serif;
            margin: 0;
            padding: 20px;
            background: linear-gradient(135deg, #0a0a0a 0%, #1a1a2e 50%, #16213e 100%);
            color: #ffffff;
            min-height: 100vh;
        }
        .header {
            text-align: center;
            margin-bottom: 40px;
            padding: 30px;
            background: linear-gradient(45deg, #ff6b6b, #4ecdc4, #45b7d1);
            border-radius: 15px;
            box-shadow: 0 10px 30px rgba(0,0,0,0.3);
        }
        .header h1 {
            font-size: 2.5em;
            margin: 0;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.5);
        }
        .stats {
            display: flex;
            justify-content: center;
            gap: 30px;
            margin: 30px 0;
            flex-wrap: wrap;
        }
        .stat {
            background: rgba(255,255,255,0.1);
            padding: 20px;
            border-radius: 10px;
            text-align: center;
        }
        .stat-number {
            font-size: 2em;
            font-weight: bold;
            color: #4ecdc4;
        }
        .originals {
            display: flex;
            gap: 20px;
            margin: 30px 0;
            justify-content: center;
            flex-wrap: wrap;
        }
        .original-card {
            background: rgba(255,255,255,0.05);
            padding: 20px;
            border-radius: 15px;
            text-align: center;
        }
        .original-card img {
            max-width: 150px;
            max-height: 150px;
            border-radius: 10px;
            object-fit: cover;
        }
        .variants-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
            gap: 25px;
            margin-top: 30px;
        }
        .variant-card {
            background: rgba(255,255,255,0.08);
            border-radius: 15px;
            padding: 20px;
            box-shadow: 0 8px 32px rgba(0,0,0,0.3);
            border: 1px solid rgba(255,255,255,0.1);
            transition: transform 0.3s ease;
        }
        .variant-card:hover {
            transform: translateY(-5px);
        }
        .variant-image {
            width: 100%;
            border-radius: 10px;
            margin-bottom: 15px;
        }
        .variant-title {
            font-size: 1.3em;
            font-weight: bold;
            margin-bottom: 10px;
            color: #4ecdc4;
        }
        .variant-details {
            font-size: 0.9em;
            line-height: 1.6;
            opacity: 0.8;
        }
        .badge {
            display: inline-block;
            background: #4ecdc4;
            color: #000;
            padding: 4px 8px;
            border-radius: 4px;
            font-size: 0.8em;
            margin: 2px;
            font-weight: bold;
        }
        .failed {
            background: rgba(255,0,0,0.1);
            border: 1px solid rgba(255,0,0,0.3);
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>🎨🔮 Галерея Мульти-Вариантов</h1>
        <p>Объединение 999.png + vertical_02_portrait.jpg через FLUX Kontext Max</p>
    </div>
    
    <div class="stats">
        <div class="stat">
            <div class="stat-number">${successResults.length}</div>
            <div>Успешных вариантов</div>
        </div>
        <div class="stat">
            <div class="stat-number">${avgTime}с</div>
            <div>Среднее время</div>
        </div>
        <div class="stat">
            <div class="stat-number">${Math.round(totalTime / 60)}м</div>
            <div>Общее время</div>
        </div>
    </div>
    
    <div class="originals">
        <div class="original-card">
            <h3>🔢 Логотип 999</h3>
            <img src="original_999.png" alt="999 Logo">
        </div>
        <div class="original-card">
            <h3>👩 Божественный портрет</h3>
            <img src="original_portrait.jpg" alt="Portrait">
        </div>
    </div>
    
    <div class="variants-grid">
        ${successResults.map(result => {
          const config = result.config
          const speedBadge = result.generation_time < 20 ? "⚡ Быстро" : "🧘 Медленно"
          
          return `
            <div class="variant-card">
                <div class="variant-title">🎭 ${config.name}</div>
                <img src="${path.basename(result.local_path)}" alt="${config.name}" class="variant-image">
                <div class="variant-details">
                    <span class="badge">${speedBadge}</span>
                    <span class="badge">${result.generation_time}с</span>
                    <span class="badge">${result.file_size}KB</span><br>
                    🎨 Стиль: ${config.name}<br>
                    ⚙️ Параметры: ${config.width}x${config.height}<br>
                    🎛️ Шаги: ${config.num_inference_steps}, Guidance: ${config.guidance_scale}<br>
                    📝 Промпт: ${config.prompt.substring(0, 100)}...
                </div>
            </div>
          `
        }).join('')}
        
        ${failedResults.map(result => {
          return `
            <div class="variant-card failed">
                <div class="variant-title">❌ ${result.config.name}</div>
                <div class="variant-details">
                    Ошибка: ${result.error}
                </div>
            </div>
          `
        }).join('')}
    </div>
</body>
</html>`
  
  const htmlPath = path.join(outputDir, 'variants_gallery.html')
  await fs.writeFile(htmlPath, html)
  console.log(`🎨 HTML галерея создана: ${htmlPath}`)
  
  // Автоматическое открытие галереи
  const { exec } = require('child_process')
  exec(`open "${htmlPath}"`, (error) => {
    if (error) {
      console.log('⚠️ Откройте галерею вручную:')
      console.log(`🎨 ${htmlPath}`)
    } else {
      console.log('✅ Галерея открыта в браузере')
    }
  })
}

// Копирование оригинальных изображений для галереи
async function copyOriginalImages(outputDir) {
  try {
    const original999Path = path.join(outputDir, 'original_999.png')
    const originalPortraitPath = path.join(outputDir, 'original_portrait.jpg')
    
    await fs.copyFile(IMAGE_999_PATH, original999Path)
    await fs.copyFile(PORTRAIT_PATH, originalPortraitPath)
    
    console.log('📋 Оригинальные изображения скопированы в галерею')
  } catch (error) {
    console.log('⚠️ Не удалось скопировать оригинальные изображения:', error.message)
  }
}

// Запуск генерации
generateMultiImageVariants()
  .then(results => {
    const successCount = results.filter(r => r.success).length
    const failedCount = results.filter(r => !r.success).length
    
    console.log('\n🎉 Генерация мульти-вариантов завершена!')
    console.log(`✅ Успешно создано: ${successCount} вариантов`)
    if (failedCount > 0) {
      console.log(`❌ Ошибок: ${failedCount}`)
    }
    console.log('🎨 Галерея автоматически открыта в браузере')
    
    setTimeout(() => {
      process.exit(0)
    }, 3000)
  })
  .catch(error => {
    console.error('💥 Критическая ошибка:', error)
    process.exit(1)
  })
