#!/usr/bin/env node

/**
 * 🎤 ГЕНЕРАЦИЯ КРУПНЫХ ПЛАНОВ: ПЕВИЦА В БЕЛОЙ ПАРАНДЖЕ НА КВАНТОВОМ ОБЪЕКТЕ
 * 
 * Женщина в белой парандже поет на секретном объекте с квантовыми рунами,
 * матричными эффектами и мятной цветовой схемой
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

// 30 промптов для крупных планов певицы с квантовыми эффектами
const singerQuantumPrompts = [
  {
    id: 1,
    title: "Открытие рта для пения",
    prompt: "extreme close-up of beautiful woman in white niqab singing, mouth slightly open mid-song, quantum computer runes floating in mint green air around her, Matrix-style digital effects, tiffany blue and white walls, holographic quantum symbols, mystical singing performance, cyberpunk atmosphere, professional cinematography"
  },
  {
    id: 2,
    title: "Глаза во время пения",
    prompt: "extreme close-up of expressive eyes through white niqab while singing, quantum runes reflecting in pupils, Matrix digital rain effects in mint green, tiffany blue ambient lighting, floating holographic symbols of quantum gods pantheon, emotional singing performance, cyberpunk secret facility"
  },
  {
    id: 2,
    title: "Вход на территорию",
    prompt: "woman in white dress entering Burning Man White Party area, mint green LED installations creating magical ambiance, white party decorations, desert sand under feet, starry Nevada sky, festival entrance with white fabric structures"
  },
  {
    id: 3,
    title: "Первый взгляд на вечеринку",
    prompt: "wide shot of woman in white at edge of Burning Man White Party, mint green lighting everywhere, people in white clothing dancing, desert backdrop, magical festival atmosphere, Nevada wilderness, cinematic establishing shot"
  },
  {
    id: 4,
    title: "Магия мятного освещения",
    prompt: "woman in white dress illuminated by mint green party lights, Burning Man festival vibes, desert setting, soft white fabric flowing in wind, magical glow on her face, Nevada desert landscape, ethereal atmosphere"
  },
  {
    id: 5,
    title: "Движение к танцполу",
    prompt: "woman in flowing white dress walking towards dance floor, mint green neon lights creating pathways, Burning Man White Party atmosphere, desert sand, people in white in background, Nevada night sky"
  },
  {
    id: 6,
    title: "Край танцпола",
    prompt: "woman in white standing at edge of dance floor, mint green lighting from all directions, Burning Man White Party in full swing, desert festival energy, white-dressed crowd dancing, magical Nevada night"
  },
  {
    id: 7,
    title: "Ощущение музыки",
    prompt: "close-up of woman in white dress feeling the music, mint green stage lights, Burning Man festival atmosphere, eyes closed in bliss, white fabric catching desert wind, Nevada desert party vibes"
  },
  {
    id: 8,
    title: "Первые шаги на танцпол",
    prompt: "woman in white taking first steps onto Burning Man dance floor, mint green ground lighting, white party atmosphere, desert sand mixed with dance floor, festival energy building, Nevada landscape"
  },

  // ЧАСТЬ II: НА ТАНЦПОЛЕ (кадры 9-20)
  {
    id: 9,
    title: "Центр танцпола",
    prompt: "woman in flowing white dress in center of Burning Man dance floor, mint green lights pulsing with music, White Party crowd in background, desert night energy, Nevada festival vibes, cinematic dance shot"
  },
  {
    id: 10,
    title: "Танец в мятном свете",
    prompt: "woman dancing in white dress, mint green neon lights creating magic around her, Burning Man White Party atmosphere, flowing fabric in motion, desert party energy, Nevada night celebration"
  },
  {
    id: 11,
    title: "Кружение в белом",
    prompt: "woman spinning in white dress on dance floor, mint green lights trailing her movement, Burning Man festival magic, white fabric flowing in desert wind, Nevada party atmosphere, ethereal dance moment"
  },
  {
    id: 12,
    title: "Руки к небу",
    prompt: "woman in white dress with arms raised to Nevada sky, mint green stage lighting from below, Burning Man White Party celebration, desert stars above, festival euphoria, cinematic upward angle"
  },
  {
    id: 13,
    title: "Танец с толпой",
    prompt: "woman in white dancing with crowd at Burning Man White Party, mint green lights everywhere, all dancers in white, desert party atmosphere, Nevada festival energy, collective celebration"
  },
  {
    id: 14,
    title: "Момент экстаза",
    prompt: "close-up of woman in white in dance ecstasy, mint green lights reflecting in her eyes, Burning Man party atmosphere, pure joy expression, white dress catching desert breeze, Nevada night magic"
  },
  {
    id: 15,
    title: "Взаимодействие с толпой",
    prompt: "woman in white connecting with other dancers, mint green party lighting, Burning Man White Party community spirit, desert celebration, Nevada festival bonds, white-dressed crowd interaction"
  },
  {
    id: 16,
    title: "Танец-медитация",
    prompt: "woman in white in meditative dance state, mint green ambient lighting, Burning Man spiritual atmosphere, peaceful expression, desert energy connection, Nevada transformative moment"
  },
  {
    id: 17,
    title: "Поток движения",
    prompt: "woman in flowing white dress in fluid dance motion, mint green lights creating light trails, Burning Man dance floor energy, desert party flow, Nevada festival rhythm, artistic movement capture"
  },
  {
    id: 18,
    title: "Танец с элементами",
    prompt: "woman in white dancing with desert wind, mint green lights mixing with natural elements, Burning Man harmony with nature, white fabric as extension of movement, Nevada wilderness connection"
  },
  {
    id: 19,
    title: "Центральный момент",
    prompt: "woman in white dress as focal point of dance floor, mint green lights radiating from her position, Burning Man White Party climax, desert celebration peak, Nevada festival highlight"
  },
  {
    id: 20,
    title: "Танец до рассвета",
    prompt: "woman in white dancing as night deepens, mint green party lights against star-filled Nevada sky, Burning Man endurance celebration, desert night magic, continuous festival energy"
  },

  // ЧАСТЬ III: АТМОСФЕРА ФЕСТИВАЛЯ (кадры 21-28)
  {
    id: 21,
    title: "Пустынный фон",
    prompt: "wide shot of woman in white on dance floor with Nevada desert backdrop, mint green festival installations, Burning Man landscape, white party against natural wilderness, cinematic scope"
  },
  {
    id: 22,
    title: "Фестивальные структуры",
    prompt: "woman in white near Burning Man art installations, mint green lighting on desert sculptures, White Party decorations, Nevada landscape art, festival creativity, desert transformation"
  },
  {
    id: 23,
    title: "Мятное освещение везде",
    prompt: "woman in white surrounded by mint green light installations, Burning Man technological magic, desert turned into wonderland, Nevada festival innovation, immersive lighting experience"
  },
  {
    id: 24,
    title: "Взаимодействие с искусством",
    prompt: "woman in white dress interacting with Burning Man art piece, mint green neon integrated into sculpture, desert art installation, Nevada festival creativity, White Party artistic atmosphere"
  },
  {
    id: 25,
    title: "Пустынные звезды",
    prompt: "woman in white looking up at Nevada desert stars, mint green ground lighting, Burning Man night sky, cosmic connection, desert vastness, festival under infinite sky"
  },
  {
    id: 26,
    title: "Ветер пустыни",
    prompt: "woman in flowing white dress with desert wind, mint green lights catching fabric movement, Burning Man natural elements, Nevada wilderness energy, dress dancing with wind"
  },
  {
    id: 27,
    title: "Фестивальная община",
    prompt: "woman in white as part of Burning Man community, mint green lights uniting everyone, White Party collective spirit, desert fellowship, Nevada festival bonds, shared celebration"
  },
  {
    id: 28,
    title: "Пустынная трансформация",
    prompt: "woman in white experiencing Burning Man transformation, mint green lights facilitating change, desert as catalyst, Nevada wilderness awakening, festival metamorphosis"
  },

  // ЧАСТЬ IV: КУЛЬМИНАЦИЯ И ФИНАЛ (кадры 29-33)
  {
    id: 29,
    title: "Пик вечеринки",
    prompt: "woman in white at peak of Burning Man White Party celebration, mint green lights at maximum intensity, desert dance floor explosion, Nevada festival climax, collective euphoria"
  },
  {
    id: 30,
    title: "Магический момент",
    prompt: "woman in white in transcendent party moment, mint green lights creating otherworldly atmosphere, Burning Man peak experience, desert magic culmination, Nevada spiritual high"
  },
  {
    id: 31,
    title: "Единение с пустыней",
    prompt: "woman in white connecting with Nevada desert energy, mint green lights as bridge between human and nature, Burning Man environmental harmony, festival earth connection"
  },
  {
    id: 32,
    title: "Рассветное танцевание",
    prompt: "woman in white still dancing as dawn approaches, mint green lights mixing with first desert light, Burning Man endurance celebration, Nevada sunrise beginning, night-to-day transition"
  },
  {
    id: 33,
    title: "Финальный кадр",
    prompt: "epic wide shot of woman in white on Burning Man dance floor, mint green festival lights across vast Nevada desert, White Party in full glory, cinematic finale, desert celebration masterpiece"
  }
]

// Функция для генерации изображения через Replicate API
async function generateBurningManFrame(prompt, referenceImageBase64, frameId) {
  try {
    console.log(`🎉 Генерирую кадр ${frameId}: ${prompt.substring(0, 60)}...`)
    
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
async function generateBurningManWhiteParty() {
  console.log('🎉 Начинаем генерацию сцены Burning Man White Party...\n')
  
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
  const outputDir = path.join(process.cwd(), 'output', 'burning-man-white-party', `frames_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`📁 Создана директория: ${outputDir}\n`)
  
  // Генерируем каждый кадр
  const results = []
  let successCount = 0
  
  for (let i = 0; i < burningManWhitePartyPrompts.length; i++) {
    const promptData = burningManWhitePartyPrompts[i]
    console.log(`🎬 [${i + 1}/33] ${promptData.title}`)
    
    try {
      const result = await generateBurningManFrame(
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
  await createBurningManHTMLPreview(results, outputDir, referencePhotoPath)
  
  // Выводим итоги
  console.log(`\n🎉 ГЕНЕРАЦИЯ ЗАВЕРШЕНА!`)
  console.log(`📊 Успешно: ${successCount}/${burningManWhitePartyPrompts.length} кадров`)
  console.log(`📁 Результаты: ${outputDir}`)
  console.log(`🌐 HTML презентация: ${path.join(outputDir, 'burning_man_white_party_preview.html')}`)
  
  return results
}

// Создание HTML отчета для Burning Man White Party
async function createBurningManHTMLPreview(results, outputDir, referencePhotoPath) {
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🎉 Burning Man White Party</title>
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
            background: linear-gradient(135deg, #00FF9F 0%, #00E676 50%, #4CAF50 100%);
            border-radius: 15px;
            box-shadow: 0 10px 30px rgba(0, 255, 159, 0.3);
        }
        h1 {
            margin: 0;
            font-size: 2.8em;
            text-shadow: 2px 2px 8px rgba(0,0,0,0.5);
            background: linear-gradient(135deg, #ffffff, #00FF9F);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
        }
        .subtitle {
            margin-top: 10px;
            font-size: 1.2em;
            opacity: 0.9;
        }
        .festival-description {
            margin-bottom: 40px;
            padding: 25px;
            background: rgba(26, 26, 46, 0.8);
            border-radius: 12px;
            border: 1px solid rgba(0, 255, 159, 0.3);
        }
        .festival-description h3 {
            color: #00FF9F;
            margin-top: 0;
        }
        .scene-parts {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
            gap: 20px;
            margin: 30px 0;
        }
        .part-card {
            background: rgba(26, 26, 46, 0.8);
            border-radius: 12px;
            padding: 20px;
            border: 1px solid rgba(0, 255, 159, 0.3);
        }
        .part-card h3 {
            color: #00FF9F;
            margin-top: 0;
        }
        .part-progress {
            background: rgba(0,0,0,0.3);
            border-radius: 10px;
            height: 8px;
            margin: 10px 0;
        }
        .part-progress-fill {
            background: linear-gradient(90deg, #00FF9F, #00E676);
            height: 100%;
            border-radius: 10px;
        }
        .reference-section {
            margin-bottom: 40px;
            text-align: center;
            padding: 20px;
            background: rgba(26, 26, 46, 0.8);
            border-radius: 12px;
            border: 1px solid rgba(0, 255, 159, 0.3);
        }
        .reference-image {
            max-width: 300px;
            border-radius: 12px;
            box-shadow: 0 8px 20px rgba(0,0,0,0.4);
            border: 2px solid #00FF9F;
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
            border: 1px solid rgba(0, 255, 159, 0.2);
        }
        .frame-card:hover {
            transform: translateY(-8px);
            box-shadow: 0 15px 35px rgba(0, 255, 159, 0.4);
            border-color: #00FF9F;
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
            color: #00FF9F;
            font-weight: bold;
            font-size: 1.3em;
            text-shadow: 0 2px 4px rgba(0,0,0,0.3);
        }
        .frame-title {
            color: #ffffff;
            font-size: 1.0em;
            font-weight: 600;
        }
        .part-indicator {
            font-size: 0.8em;
            padding: 4px 8px;
            border-radius: 12px;
            background: rgba(0, 255, 159, 0.2);
            color: #00FF9F;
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
            border-left: 3px solid #00FF9F;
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
            background: rgba(0, 255, 159, 0.1);
            border-radius: 12px;
            border: 1px solid rgba(0, 255, 159, 0.3);
        }
        .desert-badge {
            display: inline-block;
            background: rgba(0, 255, 159, 0.2);
            padding: 5px 10px;
            border-radius: 15px;
            font-size: 0.9em;
            margin: 5px;
            border: 1px solid rgba(0, 255, 159, 0.3);
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🎉 BURNING MAN WHITE PARTY</h1>
            <div class="subtitle">Танцпол в пустыне Невады × Мятное освещение × Белые одежды</div>
            <div class="subtitle">Магическая атмосфера фестиваля в самом сердце пустыни</div>
        </div>
        
        <div class="festival-description">
            <h3>🏜️ Концепция сцены</h3>
            <p><strong>Локация:</strong> Burning Man Festival, пустыня Невада, США</p>
            <p><strong>Атмосфера:</strong> White Party - все участники в белых одеждах под мятным неоновым освещением</p>
            <p><strong>Сюжет:</strong> Женщина в белом платье заходит на танцпол и растворяется в магии пустынного фестиваля</p>
            
            <div style="margin: 20px 0;">
                <span class="desert-badge">🏜️ Nevada Desert</span>
                <span class="desert-badge">🎊 White Party</span>
                <span class="desert-badge">💚 Mint Lighting</span>
                <span class="desert-badge">🕺 Dance Floor</span>
                <span class="desert-badge">⭐ Starry Night</span>
                <span class="desert-badge">🎨 Art Installations</span>
            </div>
        </div>
        
        <div class="scene-parts">
            <div class="part-card">
                <h3>🏃‍♀️ ЧАСТЬ I: ПРИБЛИЖЕНИЕ (1-8)</h3>
                <p>Подход к White Party через пустыню</p>
                <div class="part-progress">
                    <div class="part-progress-fill" style="width: ${(results.filter(r => r.success && r.id <= 8).length / 8) * 100}%"></div>
                </div>
                <small>${results.filter(r => r.success && r.id <= 8).length}/8 кадров</small>
            </div>
            <div class="part-card">
                <h3>💃 ЧАСТЬ II: ТАНЦПОЛ (9-20)</h3>
                <p>Танцы в мятном свете</p>
                <div class="part-progress">
                    <div class="part-progress-fill" style="width: ${(results.filter(r => r.success && r.id >= 9 && r.id <= 20).length / 12) * 100}%"></div>
                </div>
                <small>${results.filter(r => r.success && r.id >= 9 && r.id <= 20).length}/12 кадров</small>
            </div>
            <div class="part-card">
                <h3>🎨 ЧАСТЬ III: ФЕСТИВАЛЬ (21-28)</h3>
                <p>Атмосфера Burning Man</p>
                <div class="part-progress">
                    <div class="part-progress-fill" style="width: ${(results.filter(r => r.success && r.id >= 21 && r.id <= 28).length / 8) * 100}%"></div>
                </div>
                <small>${results.filter(r => r.success && r.id >= 21 && r.id <= 28).length}/8 кадров</small>
            </div>
            <div class="part-card">
                <h3>🌅 ЧАСТЬ IV: ФИНАЛ (29-33)</h3>
                <p>Кульминация и рассвет</p>
                <div class="part-progress">
                    <div class="part-progress-fill" style="width: ${(results.filter(r => r.success && r.id >= 29).length / 5) * 100}%"></div>
                </div>
                <small>${results.filter(r => r.success && r.id >= 29).length}/5 кадров</small>
            </div>
        </div>
        
        <div class="reference-section">
            <h2>📸 Референсная фотография</h2>
            <img src="${path.basename(referencePhotoPath)}" alt="Референс" class="reference-image">
        </div>
        
        <div class="frames-grid">
            ${results.map(result => {
              let partName = '';
              if (result.id <= 8) partName = 'ПРИБЛИЖЕНИЕ';
              else if (result.id <= 20) partName = 'ТАНЦПОЛ';
              else if (result.id <= 28) partName = 'ФЕСТИВАЛЬ';
              else partName = 'ФИНАЛ';
              
              if (result.success) {
                return `
                    <div class="frame-card">
                        <img src="${path.basename(result.local_path)}" alt="Кадр ${result.id}" class="frame-image">
                        <div class="frame-info">
                            <div class="part-indicator">${partName}</div>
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
                            <div class="part-indicator">${partName}</div>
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
            <p>Стиль: Burning Man × White Party × Mint Green Lighting</p>
            <p>Формат: 1280x720 (16:9)</p>
            <p>Локация: Nevada Desert, USA 🏜️</p>
        </div>
    </div>
</body>
</html>`

  const htmlPath = path.join(outputDir, 'burning_man_white_party_preview.html')
  await fs.writeFile(htmlPath, html)
  
  // Копируем референсное фото в директорию результатов
  await fs.copyFile(referencePhotoPath, path.join(outputDir, path.basename(referencePhotoPath)))
  
  console.log(`📄 HTML презентация создана: ${htmlPath}`)
}

// Запуск если файл вызван напрямую
if (require.main === module) {
  generateBurningManWhiteParty()
    .then(results => {
      const successCount = results.filter(r => r.success).length
      console.log(`\n🎉 Генерация Burning Man White Party завершена!`)
      console.log(`🎬 Создано ${successCount} кадров пустынной вечеринки`)
      console.log(`📐 Формат: 1280x720 (16:9)`)
      console.log(`🏜️ Локация: Nevada Desert, Burning Man Festival`)
      process.exit(0)
    })
    .catch(error => {
      console.error('\n❌ Критическая ошибка:', error)
      process.exit(1)
    })
}

module.exports = { generateBurningManWhiteParty }
