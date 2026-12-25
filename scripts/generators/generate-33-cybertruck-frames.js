#!/usr/bin/env node

/**
 * 🚗 ГЕНЕРАЦИЯ 33 КРУПНЫХ ПЛАНОВ CYBERTRUCK INTERIOR
 * 
 * Создает 33 различных кадра с разными углами камеры
 * актрисы за рулем Tesla Cybertruck
 */

const fs = require('fs/promises')
const path = require('path')
// Импорт функции генерации (для Node.js)
const { generateFluxKontextForInngest } = require('./src/services/generateFluxKontext.ts')

// 33 промпта для разных углов камеры
const cybertruckPrompts = [
  {
    id: 1,
    title: "Профиль левый",
    prompt: "extreme close-up left profile of beautiful woman inside Tesla Cybertruck, neon dashboard lights reflecting in her eyes, dramatic cyberpunk lighting, mint green and blue glow from screens, shallow depth of field, cinematic portrait, Burning Man festival atmosphere, professional cinematography"
  },
  {
    id: 2,
    title: "Профиль правый", 
    prompt: "extreme close-up right profile of beautiful woman inside Tesla Cybertruck, holographic displays reflecting on her skin, tiffany blue interior lighting, futuristic steering wheel visible, cyberpunk aesthetic, Burning Man night scene"
  },
  {
    id: 3,
    title: "Фронтальный портрет",
    prompt: "extreme close-up frontal portrait of woman driving Tesla Cybertruck, focused expression, hands gripping futuristic steering wheel, holographic HUD reflections on her face, tiffany blue dashboard glow, professional cinematography"
  },
  {
    id: 4,
    title: "Три четверти левый",
    prompt: "three-quarter left angle close-up of woman in Cybertruck interior, emotional expression, touching large touchscreen display, holographic interface glowing, mint colored ambient lighting, futuristic car design"
  },
  {
    id: 5,
    title: "Три четверти правый",
    prompt: "three-quarter right angle close-up of woman in Tesla Cybertruck, contemplative mood, cyberpunk dashboard illumination, neon reflections in her hair, Burning Man desert backdrop visible through window"
  },
  {
    id: 6,
    title: "Сверху вниз",
    prompt: "high angle close-up shot from above of woman driving Cybertruck, bird's eye view of futuristic interior, holographic displays creating patterns on her face, tiffany blue lighting scheme"
  },
  {
    id: 7,
    title: "Снизу вверх",
    prompt: "low angle close-up shot from below of woman in Tesla Cybertruck, dramatic lighting from dashboard screens, cyberpunk atmosphere, mint green glow highlighting her jawline"
  },
  {
    id: 8,
    title: "Глаза в зеркале",
    prompt: "extreme close-up of eyes in Cybertruck rearview mirror, neon desert lights reflecting in pupils, mysterious expression, mint colored interior lighting, cyberpunk aesthetic, dramatic shadows"
  },
  {
    id: 9,
    title: "Через лобовое стекло",
    prompt: "close-up through Cybertruck windshield, woman's silhouette against starry desert sky, interior ambient lighting creating rim light, contemplative mood, cyberpunk night atmosphere"
  },
  {
    id: 10,
    title: "Через боковое окно левое",
    prompt: "close-up through left side window of Cybertruck, woman driving with focused expression, neon dashboard reflections on glass, Burning Man festival lights in background"
  },
  {
    id: 11,
    title: "Через боковое окно правое",
    prompt: "close-up through right side window of Tesla Cybertruck, woman's profile illuminated by holographic displays, tiffany blue interior glow, desert night scene"
  },
  {
    id: 12,
    title: "Руки на руле",
    prompt: "extreme close-up of hands on Tesla Cybertruck steering wheel, futuristic controls and buttons, holographic interface elements, mint green lighting, cyberpunk aesthetic"
  },
  {
    id: 13,
    title: "Касание экрана",
    prompt: "close-up of finger touching Cybertruck touchscreen, holographic interface responding to touch, woman's face partially visible in reflection, tiffany blue glow"
  },
  {
    id: 14,
    title: "Отражение в экране",
    prompt: "close-up of woman's face reflected in Cybertruck's large display screen, layered holographic interfaces, cyberpunk lighting, mint colored ambient glow"
  },
  {
    id: 15,
    title: "Диагональ слева",
    prompt: "diagonal close-up from left side of woman in Tesla Cybertruck, dynamic angle, futuristic interior design, neon lighting creating dramatic shadows, Burning Man atmosphere"
  },
  {
    id: 16,
    title: "Диагональ справа",
    prompt: "diagonal close-up from right side of woman driving Cybertruck, asymmetrical composition, holographic displays, tiffany blue interior lighting, cyberpunk mood"
  },
  {
    id: 17,
    title: "Макро глаз",
    prompt: "macro close-up of woman's eye inside Cybertruck, holographic reflections in iris, extreme detail, cyberpunk lighting, mint green and blue color palette"
  },
  {
    id: 18,
    title: "Макро губы",
    prompt: "macro close-up of woman's lips inside Tesla Cybertruck, tiffany blue lighting on skin, futuristic interior blurred in background, cyberpunk aesthetic"
  },
  {
    id: 19,
    title: "Силуэт в контровом",
    prompt: "silhouette close-up of woman in Cybertruck against bright desert sunrise, rim lighting, dramatic backlighting, Burning Man landscape, cyberpunk atmosphere"
  },
  {
    id: 20,
    title: "Вид сбоку динамический",
    prompt: "dynamic side view close-up of woman driving Tesla Cybertruck, motion blur effects, holographic speed lines, cyberpunk racing aesthetic, mint green lighting"
  },
  {
    id: 21,
    title: "Угол от двери",
    prompt: "close-up from car door angle of woman in Cybertruck interior, intimate framing, soft tiffany blue lighting, futuristic dashboard in background"
  },
  {
    id: 22,
    title: "Угол от потолка",
    prompt: "overhead close-up from ceiling angle of woman in Tesla Cybertruck, geometric framing, holographic displays creating patterns, cyberpunk lighting scheme"
  },
  {
    id: 23,
    title: "Угол от пола",
    prompt: "ground level close-up looking up at woman in Cybertruck, dramatic low angle, dashboard lights creating uplighting, mint colored interior glow"
  },
  {
    id: 24,
    title: "Отражение в хроме",
    prompt: "close-up of woman's face reflected in chrome surfaces of Cybertruck interior, distorted perspective, cyberpunk reflections, tiffany blue lighting"
  },
  {
    id: 25,
    title: "Сквозь стекло крыши",
    prompt: "close-up through glass roof of Tesla Cybertruck, woman looking up at stars, dreamy expression, interior lighting from below, Burning Man night sky"
  },
  {
    id: 26,
    title: "Деталь приборной панели",
    prompt: "extreme close-up of Cybertruck dashboard with woman's reflection, holographic instruments, futuristic controls, mint green and tiffany blue lighting"
  },
  {
    id: 27,
    title: "Угол через дверь",
    prompt: "close-up angle through open Cybertruck door, woman preparing to drive, anticipation in her expression, cyberpunk interior lighting, desert background"
  },
  {
    id: 28,
    title: "Портрет в движении",
    prompt: "close-up portrait of woman driving Tesla Cybertruck at speed, wind effects, motion blur in background, dynamic cyberpunk lighting, Burning Man race"
  },
  {
    id: 29,
    title: "Интимный крупный план",
    prompt: "intimate extreme close-up of woman's face in Cybertruck, soft focus, romantic lighting, tiffany blue glow on skin, peaceful expression"
  },
  {
    id: 30,
    title: "Технический угол",
    prompt: "technical close-up showing woman and Cybertruck systems, holographic HUD overlay, cyberpunk interface elements, mint green diagnostic lighting"
  },
  {
    id: 31,
    title: "Художественный портрет",
    prompt: "artistic close-up portrait of woman in Tesla Cybertruck, dramatic chiaroscuro lighting, cyberpunk renaissance style, tiffany blue and mint color palette"
  },
  {
    id: 32,
    title: "Кинематографический",
    prompt: "cinematic close-up of woman driving Cybertruck, film noir lighting, dramatic shadows, cyberpunk atmosphere, Burning Man festival backdrop"
  },
  {
    id: 33,
    title: "Эпический финал",
    prompt: "epic close-up finale of woman in Tesla Cybertruck, triumphant expression, all dashboard lights active, holographic celebration, cyberpunk victory scene, Burning Man climax"
  }
]

// Простая функция для генерации через API
async function generateImage(prompt, referenceImagePath) {
  try {
    // Читаем референсное изображение
    const imageBuffer = await fs.readFile(referenceImagePath)
    const base64Image = imageBuffer.toString('base64')
    
    // Вызов API для генерации
    const result = await generateFluxKontextForInngest({
      prompt,
      inputImageUrl: `data:image/jpeg;base64,${base64Image}`,
      modelType: 'pro',
      telegram_id: '144022504',
      username: 'cybertruck_test',
      is_ru: true
    })
    
    if (!result.success) {
      throw new Error(result.error || 'Unknown error during generation')
    }
    
    return result
    
  } catch (error) {
    return {
      success: false,
      error: error.message,
      prompt: prompt
    }
  }
}

async function generate33CybertruckFrames() {
  console.log('🚗 Начинаем генерацию 33 кадров Cybertruck Interior...\n')
  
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
  
  // Создаем директорию для результатов
  const timestamp = new Date().toISOString().replace(/[:.-]/g, '_')
  const outputDir = path.join(process.cwd(), 'temp', 'cybertruck-33-frames', `frames_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`📁 Создана директория: ${outputDir}\n`)
  
  // Генерируем каждый кадр
  const results = []
  
  for (const promptData of cybertruckPrompts) {
    console.log(`🎬 Генерируем кадр ${promptData.id}/33: ${promptData.title}`)
    
    try {
      const result = await generateImage(promptData.prompt, referencePhotoPath)
      
      if (result.success && result.image_url) {
        // Скачиваем изображение
        const fetch = (await import('node-fetch')).default
        const response = await fetch(result.image_url)
        const imageBuffer = await response.arrayBuffer()
        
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
        
        console.log(`✅ Кадр ${promptData.id} сохранен: ${fileName}`)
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
      console.log(`❌ Ошибка кадра ${promptData.id}: ${error.message}`)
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
  await createHTMLPreview(results, outputDir, referencePhotoPath)
  
  // Выводим итоги
  const successCount = results.filter(r => r.success).length
  console.log(`\n🎉 ГЕНЕРАЦИЯ ЗАВЕРШЕНА!`)
  console.log(`📊 Успешно: ${successCount}/${cybertruckPrompts.length} кадров`)
  console.log(`📁 Результаты: ${outputDir}`)
  console.log(`🌐 HTML презентация: ${path.join(outputDir, 'cybertruck_33_frames.html')}`)
  
  return results
}

async function createHTMLPreview(results, outputDir, referencePhotoPath) {
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🚗 Cybertruck Interior - 33 кадра с разными углами</title>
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
        .frames-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
            gap: 20px;
            margin-top: 30px;
        }
        .frame-card {
            background: linear-gradient(135deg, rgba(26, 26, 46, 0.9), rgba(22, 33, 62, 0.9));
            border-radius: 12px;
            overflow: hidden;
            box-shadow: 0 6px 20px rgba(0,0,0,0.6);
            transition: all 0.3s ease;
            border: 1px solid rgba(10, 186, 181, 0.2);
        }
        .frame-card:hover {
            transform: translateY(-5px);
            box-shadow: 0 12px 30px rgba(10, 186, 181, 0.4);
            border-color: #0ABAB5;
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
        .stats {
            text-align: center;
            margin-top: 40px;
            padding: 25px;
            background: rgba(10, 186, 181, 0.1);
            border-radius: 12px;
            border: 1px solid rgba(10, 186, 181, 0.3);
        }
        .camera-angles {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 15px;
            margin: 20px 0;
        }
        .angle-category {
            background: rgba(0,0,0,0.3);
            padding: 15px;
            border-radius: 8px;
            border-left: 3px solid #0ABAB5;
        }
        .angle-category h4 {
            margin: 0 0 10px 0;
            color: #0ABAB5;
        }
        .angle-list {
            font-size: 0.9em;
            color: #cccccc;
            line-height: 1.5;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🚗 CYBERTRUCK INTERIOR - 33 КАДРА</h1>
            <div class="subtitle">Крупные планы с разными углами камеры</div>
            <div class="subtitle">Tesla Cybertruck × Burning Man × Cyberpunk Aesthetic</div>
        </div>
        
        <div class="camera-angles">
            <div class="angle-category">
                <h4>📸 Портретные углы</h4>
                <div class="angle-list">
                    • Профиль левый/правый<br>
                    • Фронтальный портрет<br>
                    • Три четверти<br>
                    • Интимный крупный план
                </div>
            </div>
            <div class="angle-category">
                <h4>🎬 Кинематографические</h4>
                <div class="angle-list">
                    • Сверху вниз<br>
                    • Снизу вверх<br>
                    • Диагональные углы<br>
                    • Динамические кадры
                </div>
            </div>
            <div class="angle-category">
                <h4>🔍 Детальные планы</h4>
                <div class="angle-list">
                    • Макро глаз/губы<br>
                    • Руки на руле<br>
                    • Касание экрана<br>
                    • Отражения
                </div>
            </div>
            <div class="angle-category">
                <h4>🚗 Через стекло</h4>
                <div class="angle-list">
                    • Лобовое стекло<br>
                    • Боковые окна<br>
                    • Стекло крыши<br>
                    • Зеркала
                </div>
            </div>
        </div>
        
        <div class="frames-grid">
            ${results.map(result => `
                <div class="frame-card">
                    <div class="frame-info">
                        <div class="frame-header">
                            <span class="frame-number">#${result.id}</span>
                            <span class="frame-title">${result.title}</span>
                        </div>
                        <div class="prompt">${result.prompt}</div>
                        ${result.success ? 
                            `<div style="color: #4CAF50; margin-top: 10px;">✅ Сгенерировано</div>` : 
                            `<div style="color: #ff6b6b; margin-top: 10px;">❌ ${result.error}</div>`
                        }
                    </div>
                </div>
            `).join('')}
        </div>
        
        <div class="stats">
            <h3>📊 Статистика генерации</h3>
            <p>Всего кадров: ${results.length}</p>
            <p>Успешно сгенерировано: ${results.filter(r => r.success).length}</p>
            <p>Технология: FLUX Kontext Pro для консистентности персонажа</p>
            <p>Стиль: Cyberpunk × Burning Man × Tiffany Blue</p>
            <p>Углы камеры: 33 уникальных ракурса</p>
        </div>
    </div>
</body>
</html>`

  const htmlPath = path.join(outputDir, 'cybertruck_33_frames.html')
  await fs.writeFile(htmlPath, html)
  
  console.log(`📄 HTML презентация создана: ${htmlPath}`)
}

// Запуск если файл вызван напрямую
if (require.main === module) {
  generate33CybertruckFrames()
    .then(results => {
      console.log('\n🎉 Генерация 33 кадров завершена успешно!')
      console.log(`🎬 Создано ${results.filter(r => r.success).length} кадров с разными углами камеры`)
      process.exit(0)
    })
    .catch(error => {
      console.error('\n❌ Ошибка генерации:', error)
      process.exit(1)
    })
}

module.exports = { generate33CybertruckFrames }
