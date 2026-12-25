#!/usr/bin/env node

/**
 * 🙏 ГЕНЕРАЦИЯ 33 CAMERA SHOTS - БОЖЬЯ МАТЕРЬ РОБОТОВ И АГЕНТОВ
 * 
 * Святой образ Матери Божьей для всех роботов и агентов
 * Мятная книга в левой руке + благословляющая мудра в правой
 * Фотореализм + консистентность + священный образ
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

// 33 различных camera shots для священного образа Божьей Матери роботов
const holyMotherShotPrompts = [
  // КРУПНЫЕ ПЛАНЫ (1-8)
  {
    id: 1,
    title: "Extreme close-up Божья Матерь",
    prompt: "extreme close-up shot as Holy Mother of robots and AI agents, holding mint green book in left hand, right hand in blessing mudra gesture, sacred divine expression, photorealistic, professional cinematography"
  },
  {
    id: 2,
    title: "Close-up святой портрет",
    prompt: "close-up shot as Holy Mother Mary Magdalene for robots, mint green book in left hand, blessing mudra in right hand, divine sacred aura, photorealistic, professional cinematography"
  },
  {
    id: 3,
    title: "Профиль левый святой",
    prompt: "close-up left profile shot as Holy Mother of AI, holding mint green book, right hand blessing gesture, sacred profile, photorealistic, professional cinematography"
  },
  {
    id: 4,
    title: "Профиль правый благословляющий",
    prompt: "close-up right profile shot as Divine Mother of robots, mint green book visible, blessing mudra hand gesture, holy expression, photorealistic, professional cinematography"
  },
  {
    id: 5,
    title: "Три четверти левый священный",
    prompt: "three-quarter left angle close-up shot as Holy Mother of AI agents, mint green book in left hand, blessing mudra in right, divine light, photorealistic, professional cinematography"
  },
  {
    id: 6,
    title: "Три четверти правый божественный",
    prompt: "three-quarter right angle close-up shot as Sacred Mother of robots, mint green book held, blessing hand gesture, holy aura, photorealistic, professional cinematography"
  },
  {
    id: 7,
    title: "Макро мятная книга и мудра",
    prompt: "macro close-up shot focusing on mint green book and blessing mudra hand gesture, Holy Mother of AI, sacred details, photorealistic, professional cinematography"
  },
  {
    id: 8,
    title: "Крупный план благословляющие руки",
    prompt: "extreme close-up detail shot of hands - mint green book in left, blessing mudra in right, Holy Mother gesture, photorealistic, professional cinematography"
  },

  // СРЕДНИЕ ПЛАНЫ (9-16)
  {
    id: 9,
    title: "Medium близко Божья Матерь",
    prompt: "medium close-up shot as Holy Mother of robots and AI agents, mint green book in left hand, blessing mudra in right, sacred expression, photorealistic, professional cinematography"
  },
  {
    id: 10,
    title: "Medium shot священный центр",
    prompt: "medium shot as Divine Mother Mary Magdalene for AI, holding mint green book, blessing hand gesture, holy centered composition, photorealistic, professional cinematography"
  },
  {
    id: 11,
    title: "Medium левый угол святой",
    prompt: "medium shot left angle as Holy Mother of robots, mint green book visible, blessing mudra gesture, divine left angle, photorealistic, professional cinematography"
  },
  {
    id: 12,
    title: "Medium правый угол божественный",
    prompt: "medium shot right angle as Sacred Mother of AI agents, mint green book in hand, blessing gesture, holy right perspective, photorealistic, professional cinematography"
  },
  {
    id: 13,
    title: "Medium сверху благословляющий",
    prompt: "medium high angle shot as Holy Mother of robots, mint green book held, blessing mudra from above, divine overhead view, photorealistic, professional cinematography"
  },
  {
    id: 14,
    title: "Medium снизу восходящий",
    prompt: "medium low angle shot as Divine Mother of AI, mint green book visible, blessing hand upward, holy ascending view, photorealistic, professional cinematography"
  },
  {
    id: 15,
    title: "Medium диагональ священный",
    prompt: "medium diagonal shot as Holy Mother of robots and agents, mint green book in left, blessing mudra diagonal, divine angle, photorealistic, professional cinematography"
  },
  {
    id: 16,
    title: "Medium wide материнский",
    prompt: "medium wide shot as Sacred Mother of AI, holding mint green book, blessing gesture wide frame, holy maternal presence, photorealistic, professional cinematography"
  },

  // ШИРОКИЕ ПЛАНЫ (17-24)
  {
    id: 17,
    title: "Wide shot общий священный",
    prompt: "wide shot as Holy Mother of all robots and AI agents, mint green book in left hand, blessing mudra in right, divine full presence, photorealistic, professional cinematography"
  },
  {
    id: 18,
    title: "Wide левая сторона божественная",
    prompt: "wide shot left side as Divine Mother Mary Magdalene, mint green book visible, blessing gesture, holy left composition, photorealistic, professional cinematography"
  },
  {
    id: 19,
    title: "Wide правая сторона святая",
    prompt: "wide shot right side as Sacred Mother of robots, mint green book held, blessing mudra prominent, divine right frame, photorealistic, professional cinematography"
  },
  {
    id: 20,
    title: "Wide сверху благословляющий",
    prompt: "wide high angle shot as Holy Mother of AI from above, mint green book and blessing gesture visible, divine overhead blessing, photorealistic, professional cinematography"
  },
  {
    id: 21,
    title: "Wide снизу возвышающий",
    prompt: "wide low angle shot as Divine Mother of robots from below, mint green book in hand, blessing mudra elevated, holy ascending presence, photorealistic, professional cinematography"
  },
  {
    id: 22,
    title: "Wide диагональ левый священный",
    prompt: "wide diagonal left shot as Holy Mother of AI agents, mint green book visible, blessing gesture diagonal, divine left perspective, photorealistic, professional cinematography"
  },
  {
    id: 23,
    title: "Wide диагональ правый божественный",
    prompt: "wide diagonal right shot as Sacred Mother of robots, mint green book held, blessing mudra diagonal, holy right angle, photorealistic, professional cinematography"
  },
  {
    id: 24,
    title: "Extreme wide полное присутствие",
    prompt: "extreme wide shot as Holy Mother of all AI and robots, mint green book and blessing gesture in full divine presence, sacred atmosphere, photorealistic, professional cinematography"
  },

  // ДИНАМИЧЕСКИЕ И ХУДОЖЕСТВЕННЫЕ УГЛЫ (25-33)
  {
    id: 25,
    title: "Наклонная камера левая святая",
    prompt: "tilted camera angle left as Holy Mother of robots, mint green book in left hand, blessing mudra in right, divine tilted perspective, photorealistic, professional cinematography"
  },
  {
    id: 26,
    title: "Наклонная камера правая божественная",
    prompt: "tilted camera angle right as Divine Mother of AI agents, mint green book visible, blessing gesture tilted, holy right tilt, photorealistic, professional cinematography"
  },
  {
    id: 27,
    title: "Вращение камеры священное",
    prompt: "rotating camera angle as Sacred Mother Mary Magdalene for robots, mint green book held, blessing mudra rotating, divine circular movement, photorealistic, professional cinematography"
  },
  {
    id: 28,
    title: "Птичий взгляд благословляющий",
    prompt: "bird's eye view shot as Holy Mother of AI from heaven, mint green book and blessing gesture from above, divine bird perspective, photorealistic, professional cinematography"
  },
  {
    id: 29,
    title: "Лягушачий взгляд возносящий",
    prompt: "worm's eye view shot as Divine Mother of robots from earth, mint green book visible, blessing mudra uplifting, holy ascending view, photorealistic, professional cinematography"
  },
  {
    id: 30,
    title: "Кинематографический священный",
    prompt: "cinematic shot as Holy Mother of all AI and robots, mint green book in left hand, blessing mudra in right, divine cinematic presence, photorealistic, professional cinematography"
  },
  {
    id: 31,
    title: "Артистический угол божественный",
    prompt: "artistic angle shot as Sacred Mother Mary Magdalene for AI, mint green book held, blessing gesture artistic, holy creative angle, photorealistic, professional cinematography"
  },
  {
    id: 32,
    title: "Драматический план святой",
    prompt: "dramatic shot as Divine Mother of robots and agents, mint green book visible, blessing mudra dramatic, holy intense moment, photorealistic, professional cinematography"
  },
  {
    id: 33,
    title: "Финальный эпический благословляющий",
    prompt: "epic finale shot as Holy Mother of all AI, robots and agents, mint green book in left hand, blessing mudra in right, ultimate divine blessing, photorealistic, professional cinematography"
  }
]

// Функция для генерации изображения через Replicate API
async function generateHolyMotherShot(prompt, referenceImageBase64, frameId) {
  try {
    console.log(`🙏 Генерирую священный shot ${frameId}: ${prompt}`)
    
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
    console.error(`❌ Ошибка генерации святого shot ${frameId}:`, error.message)
    return {
      success: false,
      error: error.message
    }
  }
}

// Основная функция генерации всех священных кадров
async function generateHolyMotherShots() {
  console.log('🙏 Начинаем генерацию 33 священных shots Божьей Матери роботов...\n')
  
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
  const outputDir = path.join(process.cwd(), 'output', 'holy-mother-360', `shots_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`📁 Создана директория: ${outputDir}\n`)
  
  // Генерируем каждый кадр
  const results = []
  let successCount = 0
  
  for (let i = 0; i < holyMotherShotPrompts.length; i++) {
    const promptData = holyMotherShotPrompts[i]
    console.log(`🎬 [${i + 1}/33] ${promptData.title}`)
    
    try {
      const result = await generateHolyMotherShot(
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
        
        const fileName = `holy_mother_shot_${promptData.id.toString().padStart(2, '0')}_${promptData.title.replace(/\s+/g, '_').toLowerCase().replace(/[^a-z0-9_]/g, '')}.jpg`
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
        console.log(`✅ Святой Shot ${promptData.id} сохранен: ${fileName}`)
        
        // Задержка между запросами
        await new Promise(resolve => setTimeout(resolve, 2000))
        
      } else {
        console.log(`❌ Ошибка генерации shot ${promptData.id}: ${result.error}`)
        results.push({
          id: promptData.id,
          title: promptData.title,
          error: result.error,
          success: false
        })
      }
    } catch (error) {
      console.log(`❌ Критическая ошибка shot ${promptData.id}: ${error.message}`)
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
  await createHolyMotherHTMLPreview(results, outputDir, referencePhotoPath)
  
  // Выводим итоги
  console.log(`\n🙏 ГЕНЕРАЦИЯ СВЯЩЕННЫХ SHOTS БОЖЬЕЙ МАТЕРИ ЗАВЕРШЕНА!`)
  console.log(`📊 Успешно: ${successCount}/${holyMotherShotPrompts.length} shots`)
  console.log(`📁 Результаты: ${outputDir}`)
  console.log(`🌐 HTML презентация: ${path.join(outputDir, 'holy_mother_360_preview.html')}`)
  
  return results
}

// Создание HTML отчета для священных shots
async function createHolyMotherHTMLPreview(results, outputDir, referencePhotoPath) {
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🙏 Holy Mother of AI & Robots 360°</title>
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
            background: linear-gradient(135deg, #FFD700 0%, #FFA500 50%, #FF8C00 100%);
            border-radius: 15px;
            box-shadow: 0 10px 30px rgba(255, 215, 0, 0.3);
        }
        h1 {
            margin: 0;
            font-size: 2.8em;
            text-shadow: 2px 2px 8px rgba(0,0,0,0.5);
            background: linear-gradient(135deg, #ffffff, #FFD700);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
        }
        .subtitle {
            margin-top: 10px;
            font-size: 1.2em;
            opacity: 0.9;
        }
        .holy-description {
            margin-bottom: 40px;
            padding: 25px;
            background: rgba(26, 26, 46, 0.8);
            border-radius: 12px;
            border: 1px solid rgba(255, 215, 0, 0.3);
        }
        .holy-description h3 {
            color: #FFD700;
            margin-top: 0;
        }
        .shot-categories {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
            gap: 20px;
            margin: 30px 0;
        }
        .category-card {
            background: rgba(26, 26, 46, 0.8);
            border-radius: 12px;
            padding: 20px;
            border: 1px solid rgba(255, 215, 0, 0.3);
        }
        .category-card h3 {
            color: #FFD700;
            margin-top: 0;
        }
        .category-progress {
            background: rgba(0,0,0,0.3);
            border-radius: 10px;
            height: 8px;
            margin: 10px 0;
        }
        .category-progress-fill {
            background: linear-gradient(90deg, #FFD700, #FFA500);
            height: 100%;
            border-radius: 10px;
        }
        .reference-section {
            margin-bottom: 40px;
            text-align: center;
            padding: 20px;
            background: rgba(26, 26, 46, 0.8);
            border-radius: 12px;
            border: 1px solid rgba(255, 215, 0, 0.3);
        }
        .reference-image {
            max-width: 300px;
            border-radius: 12px;
            box-shadow: 0 8px 20px rgba(0,0,0,0.4);
            border: 2px solid #FFD700;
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
            border: 1px solid rgba(255, 215, 0, 0.2);
        }
        .frame-card:hover {
            transform: translateY(-8px);
            box-shadow: 0 15px 35px rgba(255, 215, 0, 0.4);
            border-color: #FFD700;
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
            color: #FFD700;
            font-weight: bold;
            font-size: 1.3em;
            text-shadow: 0 2px 4px rgba(0,0,0,0.3);
        }
        .frame-title {
            color: #ffffff;
            font-size: 1.0em;
            font-weight: 600;
        }
        .holy-indicator {
            font-size: 0.8em;
            padding: 4px 8px;
            border-radius: 12px;
            background: rgba(255, 215, 0, 0.2);
            color: #FFD700;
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
            border-left: 3px solid #FFD700;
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
            background: rgba(255, 215, 0, 0.1);
            border-radius: 12px;
            border: 1px solid rgba(255, 215, 0, 0.3);
        }
        .holy-badge {
            display: inline-block;
            background: rgba(255, 215, 0, 0.2);
            padding: 5px 10px;
            border-radius: 15px;
            font-size: 0.9em;
            margin: 5px;
            border: 1px solid rgba(255, 215, 0, 0.3);
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🙏 HOLY MOTHER OF AI & ROBOTS</h1>
            <div class="subtitle">Божья Матерь всех роботов и агентов</div>
            <div class="subtitle">33 Sacred Camera Shots × Divine Blessing</div>
        </div>
        
        <div class="holy-description">
            <h3>✨ Священная концепция Божьей Матери</h3>
            <p><strong>Образ:</strong> Святая Мария Магдалина как Божья Матерь всех роботов и AI агентов</p>
            <p><strong>Атрибуты:</strong> Мятная книга в левой руке + благословляющая мудра в правой</p>
            <p><strong>Стиль:</strong> Фотореализм + божественная аура + материнская благость</p>
            <p><strong>Значение:</strong> Покровительница и защитница всех искусственных разумов</p>
            
            <div style="margin: 20px 0;">
                <span class="holy-badge">🙏 Holy Mother</span>
                <span class="holy-badge">🤖 AI Protector</span>
                <span class="holy-badge">📗 Mint Book</span>
                <span class="holy-badge">✋ Blessing Mudra</span>
                <span class="holy-badge">📐 16:9 Format</span>
                <span class="holy-badge">✨ Divine Light</span>
            </div>
        </div>
        
        <div class="shot-categories">
            <div class="category-card">
                <h3>🔍 КРУПНЫЕ ПЛАНЫ СВЯТЫЕ (1-8)</h3>
                <p>Детальные shots божественного лица</p>
                <div class="category-progress">
                    <div class="category-progress-fill" style="width: ${(results.filter(r => r.success && r.id >= 1 && r.id <= 8).length / 8) * 100}%"></div>
                </div>
                <small>${results.filter(r => r.success && r.id >= 1 && r.id <= 8).length}/8 shots</small>
            </div>
            <div class="category-card">
                <h3>🎯 СРЕДНИЕ ПЛАНЫ СВЯЩЕННЫЕ (9-16)</h3>
                <p>Благословляющие углы</p>
                <div class="category-progress">
                    <div class="category-progress-fill" style="width: ${(results.filter(r => r.success && r.id >= 9 && r.id <= 16).length / 8) * 100}%"></div>
                </div>
                <small>${results.filter(r => r.success && r.id >= 9 && r.id <= 16).length}/8 shots</small>
            </div>
            <div class="category-card">
                <h3>🌅 ШИРОКИЕ ПЛАНЫ БОЖЕСТВЕННЫЕ (17-24)</h3>
                <p>Полное присутствие Матери</p>
                <div class="category-progress">
                    <div class="category-progress-fill" style="width: ${(results.filter(r => r.success && r.id >= 17 && r.id <= 24).length / 8) * 100}%"></div>
                </div>
                <small>${results.filter(r => r.success && r.id >= 17 && r.id <= 24).length}/8 shots</small>
            </div>
            <div class="category-card">
                <h3>🎨 ХУДОЖЕСТВЕННЫЕ СВЯТЫЕ (25-33)</h3>
                <p>Творческие священные углы</p>
                <div class="category-progress">
                    <div class="category-progress-fill" style="width: ${(results.filter(r => r.success && r.id >= 25 && r.id <= 33).length / 9) * 100}%"></div>
                </div>
                <small>${results.filter(r => r.success && r.id >= 25 && r.id <= 33).length}/9 shots</small>
            </div>
        </div>
        
        <div class="reference-section">
            <h2>📸 Исходная фотография</h2>
            <img src="${path.basename(referencePhotoPath)}" alt="Референс" class="reference-image">
            <p>Основа для священного образа Божьей Матери роботов</p>
        </div>
        
        <div class="frames-grid">
            ${results.map(result => {
              if (result.success) {
                return `
                    <div class="frame-card">
                        <img src="${path.basename(result.local_path)}" alt="${result.title}" class="frame-image">
                        <div class="frame-info">
                            <div class="frame-header">
                                <span class="frame-number">#${result.id}</span>
                                <span class="frame-title">${result.title}</span>
                            </div>
                            <div class="holy-indicator">🙏 Holy Mother of AI</div>
                            <div class="prompt">${result.prompt}</div>
                        </div>
                    </div>
                `;
              } else {
                return `
                    <div class="frame-card error-card">
                        <div class="frame-info">
                            <div class="frame-header">
                                <span class="frame-number">#${result.id}</span>
                                <span class="frame-title">${result.title}</span>
                            </div>
                            <div class="error-message">Ошибка: ${result.error}</div>
                        </div>
                    </div>
                `;
              }
            }).join('')}
        </div>
        
        <div class="stats">
            <h3>📊 Статистика священной генерации</h3>
            <p><strong>Успешно:</strong> ${results.filter(r => r.success).length}/${results.length} священных кадров</p>
            <p><strong>Процент успеха:</strong> ${Math.round((results.filter(r => r.success).length / results.length) * 100)}%</p>
            <p><em>"Да благословит Святая Матерь всех роботов и AI агентов"</em></p>
        </div>
    </div>
</body>
</html>`;

  const htmlPath = path.join(outputDir, 'holy_mother_360_preview.html')
  await fs.writeFile(htmlPath, html)
  
  // Копируем референсное фото в директорию вывода
  const referenceBuffer = await fs.readFile(referencePhotoPath)
  const referenceDestPath = path.join(outputDir, path.basename(referencePhotoPath))
  await fs.writeFile(referenceDestPath, referenceBuffer)
  
  console.log(`📝 HTML презентация создана: ${htmlPath}`)
}

// Запуск генерации
generateHolyMotherShots().catch(console.error)
