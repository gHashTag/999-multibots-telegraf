#!/usr/bin/env node

/**
 * 🕌 ГЕНЕРАЦИЯ 33 СЦЕН: ПАРАНДЖА НА СЕКРЕТНОМ ОБЪЕКТЕ
 * 
 * Расширенная версия с детальным показом секретного объекта
 * в стиле tiffany blue, cyberpunk facility
 */

const fs = require('fs/promises')
const path = require('path')
const axios = require('axios')
require('dotenv').config()

// Проверяем наличие Replicate API токена
if (!process.env.REPLICATE_API_TOKEN) {
  console.error('❌ REPLICATE_API_TOKEN не настроен в .env файле')
  process.exit(1)
}

// Импорт Replicate
const Replicate = require('replicate')
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
})

// 33 промпта для расширенной сцены с парандже
const extendedParanjhaPrompts = [
  // ЧАСТЬ I: ПОДХОД К ОБЪЕКТУ (кадры 1-6)
  {
    id: 1,
    title: "Подход к периметру",
    prompt: "woman in black niqab approaching high-tech security perimeter, tiffany blue scanning beams, white concrete walls with mint green accent strips, cyberpunk fortress, desert landscape, professional cinematography, mysterious atmosphere"
  },
  {
    id: 2,
    title: "Периметральная охрана",
    prompt: "security gate with tiffany blue energy barriers, woman in niqab waiting, white angular architecture, mint green sensor lights, holographic security protocols, cyberpunk checkpoint, futuristic access control"
  },
  {
    id: 3,
    title: "Первый контроль",
    prompt: "woman in black niqab at outer security checkpoint, tiffany blue ID scanner, white security booth with mint accents, automated systems, cyberpunk exterior facility, professional lighting"
  },
  {
    id: 4,
    title: "Вход в комплекс",
    prompt: "woman in niqab walking through main entrance, massive white doors with tiffany blue illumination, mint green welcome lights, futuristic facility entrance, cyberpunk architecture, cinematic shot"
  },
  {
    id: 5,
    title: "Прихожая объекта",
    prompt: "woman in black niqab in vast white reception hall, tiffany blue information displays, mint green directional lighting, holographic facility map, cyberpunk interior design, sterile environment"
  },
  {
    id: 6,
    title: "Регистрация",
    prompt: "woman in niqab at reception desk, tiffany blue holographic interface, white minimalist counter, mint green accent lighting, automated check-in system, cyberpunk facility lobby"
  },

  // ЧАСТЬ II: НАВИГАЦИЯ ПО ОБЪЕКТУ (кадры 7-15)
  {
    id: 7,
    title: "Главный коридор",
    prompt: "woman in black niqab walking down pristine white main corridor, tiffany blue trim and accents, mint green lighting strips on ceiling, holographic displays on walls, cyberpunk facility interior"
  },
  {
    id: 8,
    title: "Развилка коридоров",
    prompt: "woman in niqab at corridor intersection, tiffany blue directional holograms, white walls with mint green navigation strips, cyberpunk wayfinding system, multiple pathway options"
  },
  {
    id: 9,
    title: "Лифтовая зона",
    prompt: "woman in black niqab waiting for elevator, tiffany blue call buttons, white elevator doors with mint accents, holographic floor indicator, cyberpunk vertical transport"
  },
  {
    id: 10,
    title: "В лифте",
    prompt: "woman in niqab inside futuristic elevator, tiffany blue control panel, white interior with mint green ambient lighting, holographic floor display, cyberpunk lift cabin"
  },
  {
    id: 11,
    title: "Подземный уровень",
    prompt: "woman in black niqab exiting elevator to underground level, tiffany blue emergency lighting, white concrete walls with mint green safety strips, cyberpunk basement facility"
  },
  {
    id: 12,
    title: "Служебный коридор",
    prompt: "woman in niqab in narrow service corridor, tiffany blue utility panels, white walls with mint green pipe markings, industrial cyberpunk aesthetic, technical infrastructure"
  },
  {
    id: 13,
    title: "Техническая зона",
    prompt: "woman in black niqab passing technical equipment, tiffany blue monitoring screens, white machinery housings with mint green status lights, cyberpunk industrial area"
  },
  {
    id: 14,
    title: "Вентиляционная система",
    prompt: "woman in niqab near air filtration systems, tiffany blue air quality monitors, white ventilation units with mint green operational indicators, cyberpunk environmental controls"
  },
  {
    id: 15,
    title: "Энергетический блок",
    prompt: "woman in black niqab observing power systems, tiffany blue energy flow displays, white power units with mint green charge indicators, cyberpunk electrical infrastructure"
  },

  // ЧАСТЬ III: ИДЕНТИФИКАЦИЯ (кадры 16-21)
  {
    id: 16,
    title: "Приближение к контролю",
    prompt: "woman in black niqab approaching high-security checkpoint, tiffany blue identification terminal, white walls with mint green security accents, cyberpunk access control"
  },
  {
    id: 17,
    title: "У терминала идентификации",
    prompt: "woman in niqab standing at biometric scanner, tiffany blue holographic interface, white high-tech walls, mint green security lights, cyberpunk identification system"
  },
  {
    id: 18,
    title: "Момент снятия парандже",
    prompt: "woman lifting black niqab at security checkpoint, hands reaching to face covering, tiffany blue scanner light, white walls with mint accents, cyberpunk revelation moment"
  },
  {
    id: 19,
    title: "Лицо открывается",
    prompt: "beautiful woman removing black niqab revealing her face, tiffany blue scanner beam, white futuristic walls, mint green accent lighting, cyberpunk identity reveal"
  },
  {
    id: 20,
    title: "Биометрическое сканирование",
    prompt: "close-up of woman's face being scanned by tiffany blue laser, removed niqab in hand, white high-tech environment, mint green holographic data, cyberpunk facial recognition"
  },
  {
    id: 21,
    title: "Подтверждение личности",
    prompt: "woman's face illuminated by tiffany blue confirmation light, niqab lowered, white sterile walls, mint green 'ACCESS GRANTED' hologram, cyberpunk authentication success"
  },

  // ЧАСТЬ IV: ВНУТРИ ОБЪЕКТА (кадры 22-33)
  {
    id: 22,
    title: "Проход разрешен",
    prompt: "woman walking through opened security gate, niqab back on, tiffany blue access lights, white corridor beyond, mint green clearance indicators, cyberpunk passage granted"
  },
  {
    id: 23,
    title: "Секретная зона",
    prompt: "woman in black niqab entering classified area, tiffany blue restricted access signs, white walls with mint green clearance level indicators, cyberpunk secure zone"
  },
  {
    id: 24,
    title: "Командный центр",
    prompt: "woman in niqab in high-tech command center, tiffany blue monitoring screens everywhere, white control stations with mint green status lights, cyberpunk operations room"
  },
  {
    id: 25,
    title: "Центральный компьютер",
    prompt: "woman in black niqab at main computer terminal, tiffany blue holographic interfaces, white computing units with mint green processing indicators, cyberpunk data center"
  },
  {
    id: 26,
    title: "Лаборатория исследований",
    prompt: "woman in niqab in research laboratory, tiffany blue equipment displays, pristine white lab surfaces, mint green experiment status lights, cyberpunk science facility"
  },
  {
    id: 27,
    title: "Хранилище данных",
    prompt: "woman in black niqab in data storage vault, tiffany blue server status lights, white storage units with mint green backup indicators, cyberpunk information archive"
  },
  {
    id: 28,
    title: "Голографическая комната",
    prompt: "woman in niqab in holographic projection room, tiffany blue 3D displays floating in air, white walls with mint green projectors, cyberpunk virtual environment"
  },
  {
    id: 29,
    title: "Коммуникационный центр",
    prompt: "woman in black niqab at communication array, tiffany blue transmission displays, white communication panels with mint green signal indicators, cyberpunk contact center"
  },
  {
    id: 30,
    title: "Наблюдательная палуба",
    prompt: "woman in niqab on observation deck overlooking facility, tiffany blue panoramic displays, white railings with mint green safety lights, cyberpunk overview platform"
  },
  {
    id: 31,
    title: "Секретные файлы",
    prompt: "woman in black niqab accessing classified files, tiffany blue document projections, white secure terminal with mint green encryption indicators, cyberpunk data access"
  },
  {
    id: 32,
    title: "Миссия выполнена",
    prompt: "woman in niqab completing her mission, tiffany blue success confirmations, white facility background with mint green completion signals, cyberpunk objective achieved"
  },
  {
    id: 33,
    title: "Финальный обзор",
    prompt: "wide shot of woman in black niqab in vast white facility interior, tiffany blue architectural elements throughout, mint green accent lighting, cyberpunk headquarters, cinematic establishing shot"
  }
]

// Функция для генерации изображения через Replicate API
async function generateExtendedParanjhaFrame(prompt, referenceImageBase64, frameId) {
  try {
    console.log(`🕌 Генерирую кадр ${frameId}: ${prompt.substring(0, 60)}...`)
    
    const output = await replicate.run(
      "black-forest-labs/flux-kontext-pro",
      {
        input: {
          prompt: prompt,
          input_image: referenceImageBase64,
          width: 1280,
          height: 720,
          aspect_ratio: "16:9"
        }
      }
    )
    
    // Обрабатываем результат
    if (Array.isArray(output) && output.length > 0) {
      return {
        success: true,
        image_url: output[0]
      }
    } else if (typeof output === 'string') {
      return {
        success: true,
        image_url: output
      }
    } else {
      throw new Error('Неожиданный формат ответа от API')
    }
    
  } catch (error) {
    console.error(`❌ Ошибка генерации кадра ${frameId}:`, error.message)
    return {
      success: false,
      error: error.message
    }
  }
}

// Основная функция генерации всех кадров
async function generateExtended33ParanjhaScene() {
  console.log('🕌 Начинаем генерацию 33 сцен с парандже на секретном объекте...\n')
  
  // Используем последнее референсное фото
  const referencePhotoPath = 'storyboard-full-clip/storyboard_2025_07_06T11_26_42_514Z/playom.jpg'
  
  // Проверяем существование фото
  try {
    await fs.access(referencePhotoPath)
    console.log(`✅ Референсное фото найдено: ${referencePhotoPath}`)
  } catch (error) {
    console.error(`❌ Референсное фото не найдено: ${referencePhotoPath}`)
    return
  }
  
  // Читаем и конвертируем в base64
  const photoBuffer = await fs.readFile(referencePhotoPath)
  const base64Photo = `data:image/jpeg;base64,${photoBuffer.toString('base64')}`
  
  // Создаем директорию для результатов
  const timestamp = new Date().toISOString().replace(/[:.-]/g, '_')
  const outputDir = path.join(process.cwd(), 'output', 'parandzha-33-scenes', `frames_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`📁 Создана директория: ${outputDir}\n`)
  
  // Генерируем каждый кадр
  const results = []
  let successCount = 0
  
  for (let i = 0; i < extendedParanjhaPrompts.length; i++) {
    const promptData = extendedParanjhaPrompts[i]
    console.log(`🎬 [${i + 1}/33] ${promptData.title}`)
    
    try {
      const result = await generateExtendedParanjhaFrame(
        promptData.prompt, 
        base64Photo, 
        promptData.id
      )
      
      if (result.success && result.image_url) {
        // Скачиваем изображение
        const response = await axios.get(result.image_url, {
          responseType: 'arraybuffer'
        })
        
        const imageBuffer = response.data
        
        const fileName = `frame_${promptData.id.toString().padStart(2, '0')}_${promptData.title.replace(/\s+/g, '_').toLowerCase()}.jpg`
        const filePath = path.join(outputDir, fileName)
        
        // Сохраняем изображение
        await fs.writeFile(filePath, Buffer.from(imageBuffer))
        
        results.push({
          id: promptData.id,
          title: promptData.title,
          prompt: promptData.prompt,
          image_url: result.image_url,
          local_path: filePath,
          success: true
        })
        
        successCount++
        console.log(`✅ Кадр ${promptData.id} сохранен: ${fileName}`)
        
        // Задержка между запросами
        await new Promise(resolve => setTimeout(resolve, 2000))
        
      } else {
        console.log(`❌ Ошибка генерации кадра ${promptData.id}: ${result.error}`)
        results.push({
          id: promptData.id,
          title: promptData.title,
          error: result.error,
          success: false
        })
      }
    } catch (error) {
      console.log(`❌ Критическая ошибка кадра ${promptData.id}: ${error.message}`)
      results.push({
        id: promptData.id,
        title: promptData.title,
        error: error.message,
        success: false
      })
    }
    
    console.log('') // Пустая строка
  }
  
  // Создаем HTML презентацию
  await createExtendedHTMLPreview(results, outputDir, referencePhotoPath)
  
  // Выводим итоги
  console.log(`\n🎉 ГЕНЕРАЦИЯ ЗАВЕРШЕНА!`)
  console.log(`📊 Успешно: ${successCount}/${extendedParanjhaPrompts.length} кадров`)
  console.log(`📁 Результаты: ${outputDir}`)
  console.log(`🌐 HTML презентация: ${path.join(outputDir, 'parandzha_33_scenes_preview.html')}`)
  
  return results
}

// Создание расширенного HTML отчета
async function createExtendedHTMLPreview(results, outputDir, referencePhotoPath) {
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🕌 33 сцены: Паранджа на секретном объекте</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: linear-gradient(135deg, #0a0a0a 0%, #1a1a2e 50%, #16213e 100%);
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
            padding: 30px;
            background: linear-gradient(135deg, #0ABAB5 0%, #2E8BC0 50%, #764ba2 100%);
            border-radius: 15px;
            box-shadow: 0 10px 30px rgba(10, 186, 181, 0.3);
        }
        h1 {
            margin: 0;
            font-size: 2.8em;
            text-shadow: 2px 2px 8px rgba(0,0,0,0.5);
            background: linear-gradient(135deg, #ffffff, #0ABAB5);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
        }
        .subtitle {
            margin-top: 10px;
            font-size: 1.2em;
            opacity: 0.9;
        }
        .acts-overview {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
            gap: 20px;
            margin: 30px 0;
        }
        .act-card {
            background: rgba(26, 26, 46, 0.8);
            border-radius: 12px;
            padding: 20px;
            border: 1px solid rgba(10, 186, 181, 0.3);
        }
        .act-card h3 {
            color: #0ABAB5;
            margin-top: 0;
        }
        .act-progress {
            background: rgba(0,0,0,0.3);
            border-radius: 10px;
            height: 8px;
            margin: 10px 0;
        }
        .act-progress-fill {
            background: linear-gradient(90deg, #0ABAB5, #2E8BC0);
            height: 100%;
            border-radius: 10px;
        }
        .reference-section {
            margin-bottom: 40px;
            text-align: center;
            padding: 20px;
            background: rgba(26, 26, 46, 0.8);
            border-radius: 12px;
            border: 1px solid rgba(10, 186, 181, 0.3);
        }
        .reference-image {
            max-width: 300px;
            border-radius: 12px;
            box-shadow: 0 8px 20px rgba(0,0,0,0.4);
            border: 2px solid #0ABAB5;
        }
        .frames-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(350px, 1fr));
            gap: 25px;
            margin-top: 30px;
        }
        .frame-card {
            background: linear-gradient(135deg, rgba(26, 26, 46, 0.9), rgba(22, 33, 62, 0.9));
            border-radius: 15px;
            overflow: hidden;
            box-shadow: 0 8px 25px rgba(0,0,0,0.6);
            transition: all 0.3s ease;
            border: 1px solid rgba(10, 186, 181, 0.2);
        }
        .frame-card:hover {
            transform: translateY(-8px);
            box-shadow: 0 15px 35px rgba(10, 186, 181, 0.4);
            border-color: #0ABAB5;
        }
        .frame-image {
            width: 100%;
            height: 200px;
            object-fit: cover;
        }
        .frame-info {
            padding: 20px;
        }
        .frame-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 12px;
        }
        .frame-number {
            color: #0ABAB5;
            font-weight: bold;
            font-size: 1.3em;
            text-shadow: 0 2px 4px rgba(0,0,0,0.3);
        }
        .frame-title {
            color: #ffffff;
            font-size: 1.0em;
            font-weight: 600;
        }
        .act-indicator {
            font-size: 0.8em;
            padding: 4px 8px;
            border-radius: 12px;
            background: rgba(10, 186, 181, 0.2);
            color: #0ABAB5;
            margin-bottom: 10px;
            display: inline-block;
        }
        .prompt {
            margin-top: 12px;
            padding: 12px;
            background: rgba(0,0,0,0.4);
            border-radius: 6px;
            font-size: 0.85em;
            color: #cccccc;
            font-family: 'Monaco', 'Menlo', monospace;
            line-height: 1.4;
            border-left: 3px solid #0ABAB5;
        }
        .error-card {
            background: linear-gradient(135deg, rgba(139, 69, 19, 0.3), rgba(220, 20, 60, 0.3));
            border-color: rgba(220, 20, 60, 0.5);
        }
        .error-message {
            color: #ff6b6b;
            font-style: italic;
            padding: 12px;
            background: rgba(220, 20, 60, 0.1);
            border-radius: 6px;
            border-left: 3px solid #ff6b6b;
        }
        .stats {
            text-align: center;
            margin-top: 40px;
            padding: 25px;
            background: rgba(10, 186, 181, 0.1);
            border-radius: 12px;
            border: 1px solid rgba(10, 186, 181, 0.3);
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🕌 33 СЦЕНЫ: СЕКРЕТНЫЙ ОБЪЕКТ</h1>
            <div class="subtitle">Расширенная версия: Паранджа × Tiffany Blue × Cyberpunk</div>
            <div class="subtitle">Полное погружение в мир секретного высокотехнологичного комплекса</div>
        </div>
        
        <div class="acts-overview">
            <div class="act-card">
                <h3>🚪 АКТ I: ПОДХОД (1-6)</h3>
                <p>Проникновение через периметр охраны</p>
                <div class="act-progress">
                    <div class="act-progress-fill" style="width: ${(results.filter(r => r.success && r.id <= 6).length / 6) * 100}%"></div>
                </div>
                <small>${results.filter(r => r.success && r.id <= 6).length}/6 кадров</small>
            </div>
            <div class="act-card">
                <h3>🏃‍♀️ АКТ II: НАВИГАЦИЯ (7-15)</h3>
                <p>Исследование инфраструктуры объекта</p>
                <div class="act-progress">
                    <div class="act-progress-fill" style="width: ${(results.filter(r => r.success && r.id >= 7 && r.id <= 15).length / 9) * 100}%"></div>
                </div>
                <small>${results.filter(r => r.success && r.id >= 7 && r.id <= 15).length}/9 кадров</small>
            </div>
            <div class="act-card">
                <h3>🔍 АКТ III: ИДЕНТИФИКАЦИЯ (16-21)</h3>
                <p>Биометрический контроль доступа</p>
                <div class="act-progress">
                    <div class="act-progress-fill" style="width: ${(results.filter(r => r.success && r.id >= 16 && r.id <= 21).length / 6) * 100}%"></div>
                </div>
                <small>${results.filter(r => r.success && r.id >= 16 && r.id <= 21).length}/6 кадров</small>
            </div>
            <div class="act-card">
                <h3>🏢 АКТ IV: МИССИЯ (22-33)</h3>
                <p>Работа в секретных отделах</p>
                <div class="act-progress">
                    <div class="act-progress-fill" style="width: ${(results.filter(r => r.success && r.id >= 22).length / 12) * 100}%"></div>
                </div>
                <small>${results.filter(r => r.success && r.id >= 22).length}/12 кадров</small>
            </div>
        </div>
        
        <div class="reference-section">
            <h2>📸 Референсная фотография</h2>
            <img src="${path.basename(referencePhotoPath)}" alt="Референс" class="reference-image">
        </div>
        
        <div class="frames-grid">
            ${results.map(result => {
              let actName = '';
              if (result.id <= 6) actName = 'АКТ I: ПОДХОД';
              else if (result.id <= 15) actName = 'АКТ II: НАВИГАЦИЯ';
              else if (result.id <= 21) actName = 'АКТ III: ИДЕНТИФИКАЦИЯ';
              else actName = 'АКТ IV: МИССИЯ';
              
              if (result.success) {
                return `
                    <div class="frame-card">
                        <img src="${path.basename(result.local_path)}" alt="Кадр ${result.id}" class="frame-image">
                        <div class="frame-info">
                            <div class="act-indicator">${actName}</div>
                            <div class="frame-header">
                                <span class="frame-number">Кадр ${result.id}</span>
                                <span class="frame-title">${result.title}</span>
                            </div>
                            <div class="prompt">${result.prompt}</div>
                        </div>
                    </div>
                `
              } else {
                return `
                    <div class="frame-card error-card">
                        <div class="frame-info">
                            <div class="act-indicator">${actName}</div>
                            <div class="frame-header">
                                <span class="frame-number">Кадр ${result.id}</span>
                                <span class="frame-title">${result.title}</span>
                            </div>
                            <div class="error-message">❌ Ошибка: ${result.error}</div>
                        </div>
                    </div>
                `
              }
            }).join('')}
        </div>
        
        <div class="stats">
            <h3>📊 Статистика генерации</h3>
            <p>Успешно сгенерировано: ${results.filter(r => r.success).length} из ${results.length} кадров</p>
            <p>Процент успеха: ${Math.round((results.filter(r => r.success).length / results.length) * 100)}%</p>
            <p>Технология: FLUX Kontext Pro для консистентности персонажа</p>
            <p>Стиль: Cyberpunk × Secret Facility × Tiffany Blue</p>
            <p>Формат: 1280x720 (16:9)</p>
        </div>
    </div>
</body>
</html>`

  const htmlPath = path.join(outputDir, 'parandzha_33_scenes_preview.html')
  await fs.writeFile(htmlPath, html)
  
  // Копируем референсное фото в директорию результатов
  await fs.copyFile(referencePhotoPath, path.join(outputDir, path.basename(referencePhotoPath)))
  
  console.log(`📄 HTML презентация создана: ${htmlPath}`)
}

// Запуск если файл вызван напрямую
if (require.main === module) {
  generateExtended33ParanjhaScene()
    .then(results => {
      const successCount = results.filter(r => r.success).length
      console.log(`\n🎉 Генерация расширенной сцены завершена!`)
      console.log(`🎬 Создано ${successCount} кадров полной секретной миссии`)
      console.log(`📐 Формат: 1280x720 (16:9)`)
      process.exit(0)
    })
    .catch(error => {
      console.error('\n❌ Критическая ошибка:', error)
      process.exit(1)
    })
}

module.exports = { generateExtended33ParanjhaScene }
