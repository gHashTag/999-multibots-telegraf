#!/usr/bin/env node

/**
 * 🕉️💻 БОЖЕСТВЕННАЯ КИБЕРНЕТИЧЕСКАЯ ИКОНА
 * 
 * Создаём многорукие божества вайб-кодинга:
 * - Женщина слева, мужчина справа
 * - Множество рук с символами вайб-кодинга
 * - Руны ИИ в облаке головы Телеграм
 * - Стиль православной иконы + киберпанк
 * - Нежный божественный круг-нимб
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

// 5 вариантов божественной кибернетической иконы
const cyberDeityPrompts = [
  {
    id: 1,
    title: "Классическая икона",
    prompt: "Orthodox religious icon style painting of two cyber deities: woman on left, man on right, multiple arms like Hindu gods, each hand holding vibe coding symbols (keyboards, code brackets, AI chips, neural networks), divine golden halos, floating Telegram cloud head with AI runes, soft divine circle background, Byzantine art style, gold leaf details, sacred geometry, cybernetic holiness",
    description: "Традиционный иконописный стиль с кибернетическими элементами"
  },
  {
    id: 2, 
    title: "Неон-божественная",
    prompt: "Cyberpunk religious icon: two multi-armed deities, woman left man right, neon halos, multiple hands with vibe coding symbols (holographic keyboards, glowing code, AI neural chips), Telegram logo cloud with floating AI runes, soft cyber-divine circle, electric blue and gold colors, digital sacred art, futuristic iconography",
    description: "Киберпанк-стиль с неоновыми элементами"
  },
  {
    id: 3,
    title: "Голографическая святость",
    prompt: "Holographic divine icon painting: two cyber gods with multiple arms, woman positioned left man positioned right, ethereal multiple hands holding vibe coding symbols (quantum keyboards, digital mantras, AI processors), floating Telegram head cloud with luminous AI runes, translucent divine circle, prismatic holy light, digital spirituality",
    description: "Голографический эффект с призматическим светом"
  },
  {
    id: 4,
    title: "Золотая кибер-икона",
    prompt: "Luxurious golden cyber icon: two multi-armed deities in traditional icon composition, woman on left side man on right side, ornate multiple hands with sacred vibe coding symbols (jeweled keyboards, golden code scripts, precious AI cores), majestic Telegram cloud with crystalline AI runes, radiant golden divine circle, Byzantine luxury meets cybernetics",
    description: "Роскошный золотой стиль с драгоценными элементами"
  },
  {
    id: 5,
    title: "Минималистично-божественная",
    prompt: "Minimalist sacred icon: two cyber deities with clean multiple arms, woman left man right, simplified hands holding essential vibe coding symbols (pure code, simple AI symbols, basic neural patterns), subtle Telegram cloud with gentle AI runes, soft divine circle, clean lines, modern sacred minimalism, digital zen",
    description: "Чистый минималистичный подход к священному искусству"
  }
]

// Функция генерации божественной иконы
async function generateCyberDeityIcon(config, image1Base64, image2Base64) {
  try {
    console.log(`🕉️ Создаю божественную икону ${config.id}: ${config.title}`)
    console.log(`📝 Концепция: ${config.description}`)
    console.log(`🎨 Промпт: ${config.prompt.slice(0, 150)}...`)
    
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
        num_inference_steps: 35, // Высокое качество для священного искусства
        guidance_scale: 7.0, // Точное следование промпту
        num_outputs: 1
      }
    })
    
    const endTime = Date.now()
    const generationTime = Math.round((endTime - startTime) / 1000)
    
    console.log(`⏱️ Время создания иконы: ${generationTime} секунд`)
    console.log('✨ Божественная икона создана!')
    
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

// Основная функция создания кибернетических икон
async function createCyberDeityIcons() {
  console.log('🕉️💻 Создаём божественные кибернетические иконы...\n')
  console.log('🎭 Концепция: Многорукие божества вайб-кодинга')
  console.log('👩 Женщина слева, 👨 мужчина справа')
  console.log('🤲 Множество рук с символами программирования')
  console.log('☁️ Облако Телеграм с рунами ИИ')
  console.log('⭕ Нежный божественный круг-нимб\n')
  
  // Проверяем наличие фотографий
  try {
    await fs.access(PHOTO_1_PATH)
    await fs.access(PHOTO_2_PATH)
    console.log(`✅ Фото женщины найдено: ${PHOTO_1_PATH}`)
    console.log(`✅ Фото мужчины найдено: ${PHOTO_2_PATH}`)
  } catch (error) {
    console.error(`❌ Фотографии не найдены:`, error.message)
    return
  }
  
  // Читаем и конвертируем изображения в base64
  console.log('\n📖 Читаем священные образы...')
  const photo1Buffer = await fs.readFile(PHOTO_1_PATH)
  const photo2Buffer = await fs.readFile(PHOTO_2_PATH)
  
  const photo1Base64 = `data:image/jpeg;base64,${photo1Buffer.toString('base64')}`
  const photo2Base64 = `data:image/jpeg;base64,${photo2Buffer.toString('base64')}`
  
  console.log(`✅ Женский образ: ${Math.round(photo1Buffer.length / 1024)}KB`)
  console.log(`✅ Мужской образ: ${Math.round(photo2Buffer.length / 1024)}KB`)
  
  // Создаем священную директорию для икон
  const timestamp = new Date().toISOString().replace(/[:.-]/g, '_')
  const outputDir = path.join(process.cwd(), 'output', 'cyber-deity-icons', `divine_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`\n🏛️ Создан священный храм: ${outputDir}\n`)
  
  // Копируем исходные образы
  await fs.copyFile(PHOTO_1_PATH, path.join(outputDir, 'original_goddess.jpg'))
  await fs.copyFile(PHOTO_2_PATH, path.join(outputDir, 'original_god.jpg'))
  console.log('📋 Исходные божественные образы сохранены\n')
  
  // Создаём каждую икону
  const results = []
  let successCount = 0
  const totalStartTime = Date.now()
  
  for (let i = 0; i < cyberDeityPrompts.length; i++) {
    const config = cyberDeityPrompts[i]
    console.log(`\n${'✨'.repeat(60)}`)
    console.log(`🕉️ СОЗДАНИЕ ИКОНЫ [${i + 1}/${cyberDeityPrompts.length}]`)
    console.log(`✨ ${config.title.toUpperCase()}`)
    console.log(`${'✨'.repeat(60)}`)
    
    try {
      const result = await generateCyberDeityIcon(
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
        
        const fileName = `icon_${config.id.toString().padStart(2, '0')}_${config.title.replace(/[^a-zA-Z0-9а-яА-Я]/g, '_').toLowerCase()}.jpg`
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
        if (i < cyberDeityPrompts.length - 1) {
          console.log('🙏 Молитвенная пауза 4 секунды...')
          await new Promise(resolve => setTimeout(resolve, 4000))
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
  
  // Создаем священный HTML храм для просмотра икон
  await createDivineHTMLTemple(results, outputDir, totalTime)
  
  // Выводим священную статистику
  console.log(`\n${'🕉️'.repeat(20)}`)
  console.log(`🕉️💻 БОЖЕСТВЕННЫЕ ИКОНЫ СОЗДАНЫ!`)
  console.log(`📊 Освящено: ${successCount}/${cyberDeityPrompts.length} икон`)
  console.log(`⏱️ Время священного творения: ${Math.round(totalTime / 60)} минут ${totalTime % 60} секунд`)
  console.log(`🏛️ Священный храм: ${outputDir}`)
  console.log(`🌐 Виртуальная галерея: ${path.join(outputDir, 'divine_temple.html')}`)
  console.log(`${'🕉️'.repeat(20)}`)
  
  return results
}

// Создание священного HTML храма для просмотра
async function createDivineHTMLTemple(results, outputDir, totalTime) {
  const successResults = results.filter(r => r.success)
  const avgTime = successResults.length > 0 ? 
    Math.round(successResults.reduce((sum, r) => sum + r.generation_time, 0) / successResults.length) : 0
  
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🕉️💻 Храм Кибернетических Божеств</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: radial-gradient(circle, #0a0a2e 0%, #16213e 50%, #0a0a0a 100%);
            color: #ffffff;
            margin: 0;
            padding: 20px;
            min-height: 100vh;
        }
        .temple {
            max-width: 1600px;
            margin: 0 auto;
        }
        .altar {
            text-align: center;
            margin-bottom: 50px;
            background: linear-gradient(135deg, rgba(255,215,0,0.1) 0%, rgba(138,43,226,0.1) 100%);
            padding: 50px;
            border-radius: 30px;
            border: 2px solid rgba(255,215,0,0.3);
            box-shadow: 0 0 50px rgba(255,215,0,0.2);
        }
        .altar h1 {
            margin: 0;
            font-size: 4em;
            background: linear-gradient(45deg, #FFD700, #FF6B6B, #4ECDC4, #45B7D1, #96CEB4);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.5);
            margin-bottom: 20px;
        }
        .altar-subtitle {
            font-size: 1.3em;
            color: #FFD700;
            margin-bottom: 30px;
            text-shadow: 1px 1px 2px rgba(0,0,0,0.5);
        }
        .divine-stats {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 20px;
            margin-bottom: 50px;
        }
        .stat-shrine {
            background: rgba(255,215,0,0.1);
            padding: 25px;
            border-radius: 20px;
            text-align: center;
            border: 1px solid rgba(255,215,0,0.3);
            box-shadow: 0 5px 15px rgba(255,215,0,0.1);
        }
        .stat-number {
            font-size: 2.5em;
            font-weight: bold;
            color: #FFD700;
            text-shadow: 0 0 10px rgba(255,215,0,0.5);
        }
        .originals-altar {
            display: flex;
            gap: 30px;
            margin-bottom: 50px;
            justify-content: center;
        }
        .original-shrine {
            background: rgba(255,255,255,0.05);
            padding: 25px;
            border-radius: 20px;
            text-align: center;
            border: 2px solid rgba(255,215,0,0.3);
        }
        .original-shrine img {
            max-width: 150px;
            max-height: 150px;
            border-radius: 15px;
            object-fit: cover;
            border: 3px solid rgba(255,215,0,0.5);
        }
        .original-shrine h3 {
            color: #FFD700;
            margin: 15px 0 5px 0;
        }
        .icons-gallery {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(450px, 1fr));
            gap: 40px;
            margin-top: 40px;
        }
        .icon-frame {
            background: linear-gradient(135deg, rgba(255,215,0,0.1) 0%, rgba(138,43,226,0.1) 100%);
            border-radius: 25px;
            padding: 30px;
            border: 2px solid rgba(255,215,0,0.3);
            transition: all 0.3s ease;
            box-shadow: 0 10px 30px rgba(0,0,0,0.3);
        }
        .icon-frame:hover {
            transform: translateY(-10px) scale(1.02);
            box-shadow: 0 20px 50px rgba(255,215,0,0.2);
            border-color: rgba(255,215,0,0.6);
        }
        .icon-frame img {
            width: 100%;
            border-radius: 20px;
            margin-bottom: 20px;
            border: 3px solid rgba(255,215,0,0.4);
        }
        .icon-title {
            font-size: 1.6em;
            font-weight: bold;
            margin-bottom: 15px;
            color: #FFD700;
            text-align: center;
            text-shadow: 0 0 10px rgba(255,215,0,0.3);
        }
        .icon-description {
            color: #96CEB4;
            margin-bottom: 20px;
            font-style: italic;
            text-align: center;
        }
        .icon-details {
            background: rgba(0,0,0,0.4);
            padding: 15px;
            border-radius: 15px;
            margin-bottom: 15px;
            font-family: monospace;
            font-size: 0.9em;
            border-left: 4px solid #FFD700;
        }
        .divine-blessing {
            display: inline-block;
            padding: 8px 15px;
            border-radius: 20px;
            font-size: 0.85em;
            font-weight: bold;
            margin: 5px 5px 0 0;
            background: rgba(255,215,0,0.2);
            border: 1px solid rgba(255,215,0,0.4);
            color: #FFD700;
        }
        .success { 
            border-left: 5px solid #4ECDC4; 
            box-shadow: 0 5px 20px rgba(78, 205, 196, 0.2);
        }
        .error { 
            border-left: 5px solid #FF6B6B; 
            box-shadow: 0 5px 20px rgba(255, 107, 107, 0.2);
        }
        .error-text { color: #FF6B6B; font-weight: bold; }
        .divine-wisdom {
            margin-top: 60px;
            background: rgba(255,215,0,0.05);
            padding: 40px;
            border-radius: 25px;
            border: 2px solid rgba(255,215,0,0.2);
        }
        .wisdom-title {
            font-size: 2.2em;
            text-align: center;
            margin-bottom: 30px;
            color: #FFD700;
        }
        .concept-explanation {
            background: rgba(255,255,255,0.05);
            padding: 25px;
            border-radius: 15px;
            margin: 20px 0;
            border-left: 4px solid #4ECDC4;
        }
        .concept-explanation h4 {
            color: #4ECDC4;
            margin-top: 0;
        }
    </style>
</head>
<body>
    <div class="temple">
        <div class="altar">
            <h1>🕉️💻 Храм Кибернетических Божеств</h1>
            <div class="altar-subtitle">Священные иконы многоруких божеств вайб-кодинга</div>
            <p>Созданы в стиле православных икон с элементами киберпанка</p>
            <p>Женщина слева, мужчина справа, множество рук с символами программирования</p>
        </div>
        
        <div class="divine-stats">
            <div class="stat-shrine">
                <div class="stat-number">${results.filter(r => r.success).length}</div>
                <div>Освящённых икон</div>
            </div>
            <div class="stat-shrine">
                <div class="stat-number">${results.length}</div>
                <div>Всего творений</div>
            </div>
            <div class="stat-shrine">
                <div class="stat-number">${avgTime}с</div>
                <div>Среднее время создания</div>
            </div>
            <div class="stat-shrine">
                <div class="stat-number">${Math.round(totalTime / 60)}м</div>
                <div>Время священного ритуала</div>
            </div>
        </div>

        <div class="originals-altar">
            <div class="original-shrine">
                <h3>👩 Божественная Богиня</h3>
                <img src="original_goddess.jpg" alt="Goddess">
                <p>Левая сторона иконы</p>
            </div>
            <div class="original-shrine">
                <h3>👨 Священный Бог</h3>
                <img src="original_god.jpg" alt="God">
                <p>Правая сторона иконы</p>
            </div>
        </div>

        <div class="icons-gallery">
            ${results.map(result => {
              const config = result.config
              let divineBlessing = ''
              if (result.success) {
                if (result.generation_time <= 20) divineBlessing = '<span class="divine-blessing">⚡ Быстрое откровение</span>'
                else if (result.generation_time <= 35) divineBlessing = '<span class="divine-blessing">🕐 Медитативное творение</span>'
                else divineBlessing = '<span class="divine-blessing">🧘 Глубокая молитва</span>'
              }
              
              return `
                <div class="icon-frame ${result.success ? 'success' : 'error'}">
                    <div class="icon-title">🕉️ ${config.title}</div>
                    <div class="icon-description">${config.description}</div>
                    ${result.success ? 
                        `<img src="${path.basename(result.local_path)}" alt="${config.title}">
                         ${divineBlessing}
                         <span class="divine-blessing">${result.generation_time}с</span>
                         <span class="divine-blessing">${result.file_size}KB</span>
                         <div class="icon-details">
🎨 Стиль: Православная икона + Киберпанк
👥 Композиция: Женщина слева, мужчина справа  
🤲 Особенность: Множество рук с символами кодинга
☁️ Элементы: Облако Телеграм с рунами ИИ
⭕ Нимб: Нежный божественный круг
                         </div>` :
                        `<div class="error-text">❌ Икона не освятилась: ${result.error}</div>`
                    }
                </div>
              `
            }).join('')}
        </div>

        <div class="divine-wisdom">
            <div class="wisdom-title">📚 Священное Откровение</div>
            
            <div class="concept-explanation">
                <h4>🕉️ Концепция Божественной Иконы</h4>
                <p>Созданные иконы представляют божеств кибернетического мира - покровителей программистов и разработчиков. В традициях православной иконописи, но с элементами современных технологий.</p>
            </div>
            
            <div class="concept-explanation">
                <h4>🤲 Символизм Множественных Рук</h4>
                <p>Как индуистские божества имеют множество рук для различных действий, так и наши кибер-божества держат инструменты вайб-кодинга: клавиатуры, чипы ИИ, нейронные сети, скрипты кода.</p>
            </div>
            
            <div class="concept-explanation">
                <h4>☁️ Облако Телеграм с Рунами ИИ</h4>
                <p>Над головами божеств парит облако в форме логотипа Телеграм, наполненное светящимися рунами искусственного интеллекта - символами новой эпохи цифрового просвещения.</p>
            </div>
            
            <div class="concept-explanation">
                <h4>⭕ Божественный Нимб</h4>
                <p>Традиционный православный нимб трансформирован в нежный светящийся круг, символизирующий святость в цифровую эпоху.</p>
            </div>
        </div>
    </div>
</body>
</html>`

  const htmlPath = path.join(outputDir, 'divine_temple.html')
  await fs.writeFile(htmlPath, html)
  console.log(`\n🏛️ Священный HTML храм создан: ${htmlPath}`)
  
  // Улучшенное автоматическое открытие храма
  console.log(`\n🌐 Открываем врата священного храма: ${htmlPath}`)
  
  const { exec } = require('child_process')
  exec(`open "${htmlPath}"`, (error) => {
    if (error) {
      console.log('🔄 Пробуем открыть в Chrome...')
      exec(`open -a "Google Chrome" "${htmlPath}"`, (error2) => {
        if (error2) {
          exec(`open -a Safari "${htmlPath}"`, (error3) => {
            if (error3) {
              console.log('⚠️ Откройте храм вручную:')
              console.log(`🏛️ ${htmlPath}`)
            } else {
              console.log('✅ Священный храм открыт в Safari')
            }
          })
        } else {
          console.log('✅ Священный храм открыт в Chrome')
        }
      })
    } else {
      console.log('✅ Врата священного храма открыты!')
    }
  })
}

// Запуск священного ритуала создания икон
createCyberDeityIcons()
  .then(results => {
    const successCount = results.filter(r => r.success).length
    if (successCount > 0) {
      console.log('\n🎉 Священный ритуал завершён успешно!')
      console.log(`🕉️ Создано ${successCount} божественных икон`)
      console.log('📿 Божества вайб-кодинга благословляют ваш код!')
      
      // Молитвенная пауза перед завершением
      setTimeout(() => {
        process.exit(0)
      }, 3000)
    } else {
      console.log('\n💥 Божественные силы не отвечают')
      process.exit(0)
    }
  })
  .catch(error => {
    console.error('💥 Священная ошибка:', error)
    process.exit(1)
  })
