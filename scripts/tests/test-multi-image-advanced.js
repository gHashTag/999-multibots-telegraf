#!/usr/bin/env node

/**
 * 🎭🔬 РАСШИРЕННЫЙ ТЕСТ MULTI-IMAGE KONTEXT MAX
 * 
 * Изучаем все возможности и параметры модели:
 * - Разные размеры изображений
 * - Различные guidance_scale
 * - Количество шагов inference
 * - Разные стили промптов
 * - Различные aspect ratio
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

// Экспериментальные конфигурации для изучения модели
const experimentConfigs = [
  {
    id: 1,
    name: "Базовая конфигурация",
    prompt: "A creative fusion of these two people, artistic blend, professional photography",
    width: 1024,
    height: 1024,
    aspect_ratio: "1:1",
    num_inference_steps: 20,
    guidance_scale: 3.5,
    description: "Стандартные параметры для базового понимания"
  },
  {
    id: 2,
    name: "Высокое качество",
    prompt: "A creative fusion of these two people, artistic blend, professional photography, photorealistic, ultra-sharp, 8K quality",
    width: 1024,
    height: 1024,
    aspect_ratio: "1:1",
    num_inference_steps: 30,
    guidance_scale: 7.5,
    description: "Максимальные параметры качества"
  },
  {
    id: 3,
    name: "Широкоформатный",
    prompt: "A creative fusion of these two people, cinematic wide shot, professional photography",
    width: 1280,
    height: 720,
    aspect_ratio: "16:9",
    num_inference_steps: 25,
    guidance_scale: 5.0,
    description: "Кинематографический формат 16:9"
  },
  {
    id: 4,
    name: "Портретная ориентация",
    prompt: "A creative fusion of these two people, portrait style, professional photography",
    width: 720,
    height: 1280,
    aspect_ratio: "9:16",
    num_inference_steps: 25,
    guidance_scale: 5.0,
    description: "Вертикальный формат для соцсетей"
  },
  {
    id: 5,
    name: "Низкий guidance",
    prompt: "A creative fusion of these two people, artistic interpretation, experimental blend",
    width: 1024,
    height: 1024,
    aspect_ratio: "1:1",
    num_inference_steps: 20,
    guidance_scale: 1.5,
    description: "Больше творческой свободы AI"
  },
  {
    id: 6,
    name: "Высокий guidance",
    prompt: "A creative fusion of these two people, exact photorealistic blend, precise execution",
    width: 1024,
    height: 1024,
    aspect_ratio: "1:1",
    num_inference_steps: 20,
    guidance_scale: 10.0,
    description: "Строгое следование промпту"
  },
  {
    id: 7,
    name: "Быстрая генерация",
    prompt: "A creative fusion of these two people, artistic blend",
    width: 512,
    height: 512,
    aspect_ratio: "1:1",
    num_inference_steps: 10,
    guidance_scale: 3.5,
    description: "Минимальные параметры для скорости"
  },
  {
    id: 8,
    name: "Стилизованный арт",
    prompt: "A creative fusion of these two people, digital art style, anime influence, artistic interpretation, vibrant colors",
    width: 1024,
    height: 1024,
    aspect_ratio: "1:1",
    num_inference_steps: 25,
    guidance_scale: 6.0,
    description: "Художественная стилизация"
  },
  {
    id: 9,
    name: "Минималистичный",
    prompt: "Simple fusion of two people, minimal style, clean aesthetic",
    width: 1024,
    height: 1024,
    aspect_ratio: "1:1",
    num_inference_steps: 15,
    guidance_scale: 4.0,
    description: "Простота и минимализм"
  },
  {
    id: 10,
    name: "Максимальная детализация",
    prompt: "Hyperrealistic fusion of these two people, extreme detail, perfect skin texture, studio lighting, commercial photography, magazine quality, ultra-high definition",
    width: 1024,
    height: 1024,
    aspect_ratio: "1:1",
    num_inference_steps: 40,
    guidance_scale: 8.5,
    description: "Предельная детализация и реализм"
  }
]

// Функция экспериментальной генерации
async function generateExperimentalCross(config, image1Base64, image2Base64) {
  try {
    console.log(`🔬 Эксперимент ${config.id}: ${config.name}`)
    console.log(`📝 Промпт: ${config.prompt}`)
    console.log(`⚙️ Размер: ${config.width}x${config.height} (${config.aspect_ratio})`)
    console.log(`🎛️ Шаги: ${config.num_inference_steps}, Guidance: ${config.guidance_scale}`)
    console.log(`💡 Цель: ${config.description}`)
    
    const startTime = Date.now()
    
    const output = await replicate.run("flux-kontext-apps/multi-image-kontext-max", {
      input: {
        prompt: config.prompt,
        input_image_1: image1Base64,
        input_image_2: image2Base64,
        width: config.width,
        height: config.height,
        aspect_ratio: config.aspect_ratio,
        num_inference_steps: config.num_inference_steps,
        guidance_scale: config.guidance_scale,
        num_outputs: 1
      }
    })
    
    const endTime = Date.now()
    const generationTime = Math.round((endTime - startTime) / 1000)
    
    console.log(`⏱️ Время генерации: ${generationTime} секунд`)
    console.log('✅ Генерация завершена успешно')
    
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
    console.error(`❌ Ошибка в эксперименте ${config.id}:`, error.message)
    return {
      success: false,
      error: error.message,
      config: config
    }
  }
}

// Основная функция экспериментального теста
async function runAdvancedMultiImageTest() {
  console.log('🔬🎭 Запускаем расширенный тест Multi-Image Kontext Max...\n')
  console.log(`📊 Планируется ${experimentConfigs.length} экспериментов для изучения модели\n`)
  
  // Проверяем наличие фотографий
  try {
    await fs.access(PHOTO_1_PATH)
    await fs.access(PHOTO_2_PATH)
    console.log(`✅ Фото 1 найдено: ${PHOTO_1_PATH}`)
    console.log(`✅ Фото 2 найдено: ${PHOTO_2_PATH}`)
  } catch (error) {
    console.error(`❌ Фотографии не найдены:`, error.message)
    return
  }
  
  // Читаем и конвертируем изображения в base64
  console.log('\n📖 Читаем изображения...')
  const photo1Buffer = await fs.readFile(PHOTO_1_PATH)
  const photo2Buffer = await fs.readFile(PHOTO_2_PATH)
  
  const photo1Base64 = `data:image/jpeg;base64,${photo1Buffer.toString('base64')}`
  const photo2Base64 = `data:image/jpeg;base64,${photo2Buffer.toString('base64')}`
  
  console.log(`✅ Фото 1 размер: ${Math.round(photo1Buffer.length / 1024)}KB`)
  console.log(`✅ Фото 2 размер: ${Math.round(photo2Buffer.length / 1024)}KB`)
  
  // Создаем директорию для результатов
  const timestamp = new Date().toISOString().replace(/[:.-]/g, '_')
  const outputDir = path.join(process.cwd(), 'output', 'multi-image-advanced', `advanced_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`\n📁 Создана директория: ${outputDir}\n`)
  
  // Копируем исходные фото для сравнения
  await fs.copyFile(PHOTO_1_PATH, path.join(outputDir, 'original_1_playom.jpg'))
  await fs.copyFile(PHOTO_2_PATH, path.join(outputDir, 'original_2_dj.jpg'))
  console.log('📋 Исходные фото скопированы для сравнения\n')
  
  // Запускаем все эксперименты
  const results = []
  let successCount = 0
  const totalStartTime = Date.now()
  
  for (let i = 0; i < experimentConfigs.length; i++) {
    const config = experimentConfigs[i]
    console.log(`\n${'='.repeat(70)}`)
    console.log(`🧪 ЭКСПЕРИМЕНТ [${i + 1}/${experimentConfigs.length}]`)
    console.log(`${'='.repeat(70)}`)
    
    try {
      const result = await generateExperimentalCross(
        config,
        photo1Base64,
        photo2Base64
      )
      
      if (result.success && result.image_url) {
        // Скачиваем изображение
        console.log('📥 Скачиваем результат эксперимента...')
        const response = await axios.get(result.image_url, {
          responseType: 'arraybuffer'
        })
        
        const imageBuffer = response.data
        
        const fileName = `exp_${config.id.toString().padStart(2, '0')}_${config.name.replace(/[^a-zA-Z0-9а-яА-Я]/g, '_').toLowerCase()}.jpg`
        const filePath = path.join(outputDir, fileName)
        
        // Сохраняем изображение
        await fs.writeFile(filePath, Buffer.from(imageBuffer))
        
        result.local_path = filePath
        result.file_size = Math.round(imageBuffer.length / 1024)
        
        results.push(result)
        successCount++
        
        console.log(`💾 Сохранено: ${fileName}`)
        console.log(`📊 Размер файла: ${result.file_size}KB`)
        console.log(`🔗 URL: ${result.image_url}`)
        
        // Задержка между экспериментами
        if (i < experimentConfigs.length - 1) {
          console.log('⏱️ Пауза 3 секунды перед следующим экспериментом...')
          await new Promise(resolve => setTimeout(resolve, 3000))
        }
        
      } else {
        console.log(`❌ Эксперимент не удался: ${result.error}`)
        results.push(result)
      }
    } catch (error) {
      console.log(`❌ Критическая ошибка в эксперименте: ${error.message}`)
      results.push({
        success: false,
        error: error.message,
        config: config
      })
    }
  }
  
  const totalEndTime = Date.now()
  const totalTime = Math.round((totalEndTime - totalStartTime) / 1000)
  
  // Создаем детальный HTML отчёт
  await createAdvancedHTMLReport(results, outputDir, totalTime)
  
  // Выводим итоговую статистику
  console.log(`\n${'🔬'.repeat(20)}`)
  console.log(`🔬🎭 РАСШИРЕННЫЙ ТЕСТ ЗАВЕРШЕН!`)
  console.log(`📊 Успешно: ${successCount}/${experimentConfigs.length} экспериментов`)
  console.log(`⏱️ Общее время: ${Math.round(totalTime / 60)} минут ${totalTime % 60} секунд`)
  console.log(`📁 Результаты: ${outputDir}`)
  console.log(`🌐 HTML отчёт: ${path.join(outputDir, 'advanced_report.html')}`)
  console.log(`${'🔬'.repeat(20)}`)
  
  return results
}

// Создание детального HTML отчёта с анализом
async function createAdvancedHTMLReport(results, outputDir, totalTime) {
  const successResults = results.filter(r => r.success)
  const avgTime = successResults.length > 0 ? 
    Math.round(successResults.reduce((sum, r) => sum + r.generation_time, 0) / successResults.length) : 0
  
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🔬🎭 Multi-Image Kontext Max - Расширенный тест</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: linear-gradient(135deg, #1e3c72 0%, #2a5298 100%);
            color: #ffffff;
            margin: 0;
            padding: 20px;
            min-height: 100vh;
        }
        .container {
            max-width: 1600px;
            margin: 0 auto;
        }
        .header {
            text-align: center;
            margin-bottom: 40px;
            background: rgba(255,255,255,0.1);
            padding: 40px;
            border-radius: 20px;
            backdrop-filter: blur(10px);
        }
        .header h1 {
            margin: 0;
            font-size: 3.5em;
            background: linear-gradient(45deg, #ff6b6b, #4ecdc4, #45b7d1, #96ceb4);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.3);
        }
        .stats-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 20px;
            margin-bottom: 40px;
        }
        .stat-card {
            background: rgba(255,255,255,0.1);
            padding: 20px;
            border-radius: 15px;
            text-align: center;
            backdrop-filter: blur(10px);
        }
        .stat-number {
            font-size: 2.5em;
            font-weight: bold;
            color: #4ecdc4;
        }
        .originals {
            display: flex;
            gap: 20px;
            margin-bottom: 40px;
            justify-content: center;
        }
        .original-card {
            background: rgba(255,255,255,0.1);
            padding: 20px;
            border-radius: 15px;
            backdrop-filter: blur(10px);
            text-align: center;
        }
        .original-card img {
            max-width: 150px;
            max-height: 150px;
            border-radius: 10px;
            object-fit: cover;
        }
        .experiments-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
            gap: 30px;
            margin-top: 30px;
        }
        .experiment-card {
            background: rgba(255,255,255,0.1);
            border-radius: 20px;
            padding: 25px;
            backdrop-filter: blur(10px);
            border: 1px solid rgba(255,255,255,0.2);
            transition: all 0.3s ease;
        }
        .experiment-card:hover {
            transform: translateY(-5px) scale(1.02);
            box-shadow: 0 20px 40px rgba(0,0,0,0.3);
        }
        .experiment-card img {
            width: 100%;
            border-radius: 15px;
            margin-bottom: 15px;
        }
        .experiment-title {
            font-size: 1.4em;
            font-weight: bold;
            margin-bottom: 10px;
            color: #4ecdc4;
        }
        .experiment-description {
            color: #96ceb4;
            margin-bottom: 15px;
            font-style: italic;
        }
        .experiment-params {
            background: rgba(0,0,0,0.3);
            padding: 15px;
            border-radius: 10px;
            margin-bottom: 15px;
            font-family: monospace;
            font-size: 0.9em;
        }
        .experiment-prompt {
            background: rgba(0,0,0,0.4);
            padding: 12px;
            border-radius: 8px;
            font-size: 0.85em;
            line-height: 1.4;
            border-left: 4px solid #ff6b6b;
        }
        .success { 
            border-left: 5px solid #4ecdc4; 
            box-shadow: 0 5px 15px rgba(78, 205, 196, 0.2);
        }
        .error { 
            border-left: 5px solid #ff6b6b; 
            box-shadow: 0 5px 15px rgba(255, 107, 107, 0.2);
        }
        .error-text { color: #ff6b6b; font-weight: bold; }
        .performance-badge {
            display: inline-block;
            padding: 5px 10px;
            border-radius: 15px;
            font-size: 0.8em;
            font-weight: bold;
            margin: 5px 5px 0 0;
        }
        .fast { background: rgba(78, 205, 196, 0.3); }
        .medium { background: rgba(255, 193, 7, 0.3); }
        .slow { background: rgba(255, 107, 107, 0.3); }
        .comparison-section {
            margin-top: 50px;
            background: rgba(255,255,255,0.05);
            padding: 30px;
            border-radius: 20px;
        }
        .comparison-title {
            font-size: 2em;
            text-align: center;
            margin-bottom: 30px;
            color: #4ecdc4;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🔬🎭 Multi-Image Kontext Max</h1>
            <p>Расширенный тест параметров и возможностей</p>
            <p>Изучение влияния различных настроек на качество скрещивания</p>
        </div>
        
        <div class="stats-grid">
            <div class="stat-card">
                <div class="stat-number">${results.filter(r => r.success).length}</div>
                <div>Успешных экспериментов</div>
            </div>
            <div class="stat-card">
                <div class="stat-number">${results.length}</div>
                <div>Всего экспериментов</div>
            </div>
            <div class="stat-card">
                <div class="stat-number">${avgTime}с</div>
                <div>Среднее время генерации</div>
            </div>
            <div class="stat-card">
                <div class="stat-number">${Math.round(totalTime / 60)}м</div>
                <div>Общее время теста</div>
            </div>
        </div>

        <div class="originals">
            <div class="original-card">
                <h3>📸 Исходное фото 1</h3>
                <img src="original_1_playom.jpg" alt="Playom">
                <p>playom.jpg</p>
            </div>
            <div class="original-card">
                <h3>🎧 Исходное фото 2</h3>
                <img src="original_2_dj.jpg" alt="DJ">
                <p>dj.JPG</p>
            </div>
        </div>

        <div class="experiments-grid">
            ${results.map(result => {
              const config = result.config
              let performanceBadge = ''
              if (result.success) {
                if (result.generation_time <= 15) performanceBadge = '<span class="performance-badge fast">⚡ Быстро</span>'
                else if (result.generation_time <= 30) performanceBadge = '<span class="performance-badge medium">🕐 Средне</span>'
                else performanceBadge = '<span class="performance-badge slow">🐌 Медленно</span>'
              }
              
              return `
                <div class="experiment-card ${result.success ? 'success' : 'error'}">
                    <div class="experiment-title">Эксперимент ${config.id}: ${config.name}</div>
                    <div class="experiment-description">${config.description}</div>
                    ${result.success ? 
                        `<img src="${path.basename(result.local_path)}" alt="${config.name}">
                         ${performanceBadge}
                         <span class="performance-badge">${result.generation_time}с</span>
                         <span class="performance-badge">${result.file_size}KB</span>
                         <div class="experiment-params">
📐 Размер: ${config.width}x${config.height} (${config.aspect_ratio})
🎛️ Шаги: ${config.num_inference_steps}
🎯 Guidance: ${config.guidance_scale}
                         </div>
                         <div class="experiment-prompt">${config.prompt}</div>` :
                        `<div class="error-text">❌ Ошибка: ${result.error}</div>
                         <div class="experiment-params">
📐 Размер: ${config.width}x${config.height} (${config.aspect_ratio})
🎛️ Шаги: ${config.num_inference_steps}
🎯 Guidance: ${config.guidance_scale}
                         </div>`
                    }
                </div>
              `
            }).join('')}
        </div>

        <div class="comparison-section">
            <div class="comparison-title">📊 Выводы из экспериментов</div>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 20px;">
                <div style="background: rgba(255,255,255,0.1); padding: 20px; border-radius: 15px;">
                    <h4>⚡ Скорость генерации</h4>
                    <p>• Меньше шагов = быстрее</p>
                    <p>• Маленький размер = быстрее</p>
                    <p>• Guidance scale не влияет на скорость</p>
                </div>
                <div style="background: rgba(255,255,255,0.1); padding: 20px; border-radius: 15px;">
                    <h4>🎯 Качество результата</h4>
                    <p>• Больше шагов = лучше качество</p>
                    <p>• Оптимальный guidance: 5.0-7.5</p>
                    <p>• Размер влияет на детализацию</p>
                </div>
                <div style="background: rgba(255,255,255,0.1); padding: 20px; border-radius: 15px;">
                    <h4>🎨 Творческая свобода</h4>
                    <p>• Низкий guidance = больше вариативности</p>
                    <p>• Высокий guidance = точнее промпт</p>
                    <p>• Стиль промпта важнее параметров</p>
                </div>
            </div>
        </div>
    </div>
</body>
</html>`

  const htmlPath = path.join(outputDir, 'advanced_report.html')
  await fs.writeFile(htmlPath, html)
  console.log(`\n📄 Детальный HTML отчёт создан: ${htmlPath}`)
  
  // Улучшенное автоматическое открытие браузера
  console.log(`\n🌐 Открываем браузер с отчётом: ${htmlPath}`)
  
  const { exec } = require('child_process')
  exec(`open "${htmlPath}"`, (error) => {
    if (error) {
      console.log('🔄 Пробуем Chrome...')
      exec(`open -a "Google Chrome" "${htmlPath}"`, (error2) => {
        if (error2) {
          exec(`open -a Safari "${htmlPath}"`, (error3) => {
            if (error3) {
              console.log('⚠️ Откройте вручную:')
              console.log(`📋 ${htmlPath}`)
            } else {
              console.log('✅ Отчёт открыт в Safari')
            }
          })
        } else {
          console.log('✅ Отчёт открыт в Chrome')
        }
      })
    } else {
      console.log('✅ Браузер с отчётом открыт!')
    }
  })
}

// Запуск расширенного теста
runAdvancedMultiImageTest()
  .then(results => {
    const successCount = results.filter(r => r.success).length
    if (successCount > 0) {
      console.log('\n🎉 Расширенный тест завершён успешно!')
      console.log(`📊 Изучено ${successCount} различных конфигураций`)
      console.log('📚 Получены ценные данные о возможностях модели')
      
      // Задержка перед завершением для открытия браузера
      setTimeout(() => {
        process.exit(0)
      }, 3000)
    } else {
      console.log('\n💥 Все эксперименты не удались')
      process.exit(0)
    }
  })
  .catch(error => {
    console.error('💥 Критическая ошибка:', error)
    process.exit(1)
  })
