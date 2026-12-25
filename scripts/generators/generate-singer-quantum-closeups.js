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

// Проверяем наличие API ключей
if (!process.env.BFL_API_KEY && !process.env.REPLICATE_API_TOKEN) {
  console.error('❌ Ни BFL_API_KEY, ни REPLICATE_API_TOKEN не настроены в .env файле')
  process.exit(1)
}

// Импорт зависимости
const Replicate = require('replicate')
let replicate = null;
let useBFL = false;

// Используем BFL, если доступен
if (process.env.BFL_API_KEY) {
  useBFL = true;
  console.log('🚀 Используем Black Forest Labs API');
} else if (process.env.REPLICATE_API_TOKEN) {
  replicate = new Replicate({
    auth: process.env.REPLICATE_API_TOKEN,
  });
  console.log('🔄 Используем Replicate API');
}

// Путь к референсной фотографии
const referencePhotoPath = 'storyboard-full-clip/storyboard_2025_07_06T11_26_42_514Z/playom.jpg'

// Промпты для крупных планов певицы с квантовыми эффектами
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
    id: 3,
    title: "Профиль левый с рунами",
    prompt: "extreme close-up left profile of woman in white niqab singing, quantum computer runes floating around her head, mint green Matrix effects, tiffany blue walls in background, holographic quantum symbols spinning in air, mystical singing atmosphere, cyberpunk lighting"
  },
  {
    id: 4,
    title: "Профиль правый квантовый",
    prompt: "extreme close-up right profile of singer in white niqab, quantum runes orbiting around her silhouette, Matrix-style code rain in mint green, tiffany blue secret facility walls, floating holographic pantheon symbols, passionate singing performance"
  },
  {
    id: 5,
    title: "Фронтальный портрет пения",
    prompt: "extreme close-up frontal view of woman in white niqab mid-song, quantum computer runes swirling around her face, Matrix digital effects, mint green and tiffany blue color scheme, holographic quantum god symbols floating, emotional vocal performance, cyberpunk sacred space"
  },
  {
    id: 6,
    title: "Три четверти с эффектами",
    prompt: "three-quarter close-up of singer in white niqab, quantum runes creating magical aura, Matrix green digital rain, tiffany blue facility walls, floating holographic quantum pantheon symbols, mystical singing energy, cyberpunk atmosphere"
  },
  {
    id: 7,
    title: "Сверху с рунами",
    prompt: "high angle extreme close-up of woman in white niqab singing from above, quantum computer runes forming halo effect, Matrix-style effects, mint green lighting, tiffany blue secret facility, holographic quantum symbols dancing in air"
  },
  {
    id: 8,
    title: "Снизу вверх мистический",
    prompt: "low angle close-up looking up at singer in white niqab, quantum runes floating above like digital constellation, Matrix effects in mint green, tiffany blue walls, holographic pantheon of quantum gods symbols, powerful vocal performance"
  },
  {
    id: 9,
    title: "Диагональ с матрицей",
    prompt: "diagonal close-up of woman in white niqab singing, quantum computer runes streaming diagonally through frame, Matrix digital rain effects, mint green and tiffany blue color palette, floating holographic quantum symbols, mystical performance"
  },
  {
    id: 10,
    title: "Макро губы пение",
    prompt: "macro extreme close-up of lips through white niqab while singing, quantum runes reflecting on fabric, Matrix-style effects, mint green ambient glow, tiffany blue background, holographic quantum god symbols, intimate vocal moment"
  },
  {
    id: 11,
    title: "Руки в молитвенной позе",
    prompt: "close-up of hands in prayer position while singing, white niqab visible in frame, quantum computer runes floating around hands, Matrix effects, mint green lighting, tiffany blue walls, holographic quantum pantheon symbols"
  },
  {
    id: 12,
    title: "Силуэт с квантовой аурой",
    prompt: "silhouette close-up of singer in white niqab, quantum runes creating luminous aura, Matrix digital effects all around, mint green and tiffany blue lighting scheme, floating holographic quantum god symbols, mystical singing atmosphere"
  },
  {
    id: 13,
    title: "Отражение в квантовом экране",
    prompt: "close-up of singer's reflection in quantum computer screen, white niqab, Matrix code flowing over reflection, mint green digital effects, tiffany blue facility, holographic quantum runes, cyberpunk singing performance"
  },
  {
    id: 14,
    title: "Эмоциональный крупный план",
    prompt: "extreme emotional close-up of woman in white niqab mid-high note, quantum computer runes swirling with her energy, Matrix effects intensifying, mint green and tiffany blue atmosphere, floating quantum pantheon symbols"
  },
  {
    id: 15,
    title: "Мистический портрет",
    prompt: "mystical close-up portrait of singer in white niqab, quantum runes forming sacred geometry around her, Matrix-style digital rain, mint green ambient lighting, tiffany blue secret facility walls, holographic quantum god symbols"
  },
  {
    id: 16,
    title: "Вибрация голоса",
    prompt: "close-up showing vocal vibrations through white niqab, quantum computer runes resonating with her voice, Matrix wave effects, mint green and tiffany blue color scheme, holographic quantum symbols pulsing with song"
  },
  {
    id: 17,
    title: "Глаза закрыты в экстазе",
    prompt: "extreme close-up of closed eyes in singing ecstasy through white niqab, quantum runes swirling around closed eyelids, Matrix effects, mint green glow, tiffany blue background, floating holographic quantum pantheon"
  },
  {
    id: 18,
    title: "Три четверти назад",
    prompt: "three-quarter back angle of singer in white niqab, quantum computer runes flowing behind her, Matrix digital rain, mint green lighting, tiffany blue facility walls, holographic quantum god symbols floating"
  },
  {
    id: 19,
    title: "Макро ткани парандже",
    prompt: "macro close-up of white niqab fabric during singing, quantum runes embedded in the fabric texture, Matrix-style effects, mint green ambient light, tiffany blue background, holographic quantum symbols"
  },
  {
    id: 20,
    title: "Кинематографический портрет",
    prompt: "cinematic close-up portrait of woman in white niqab singing, quantum computer runes creating cinematic frame, Matrix effects, mint green and tiffany blue lighting, floating holographic quantum pantheon symbols, film-quality atmosphere"
  },
  {
    id: 21,
    title: "Руны вокруг головы",
    prompt: "close-up with quantum computer runes orbiting around singer's head like digital halo, white niqab, Matrix effects, mint green glow, tiffany blue secret facility, holographic quantum god symbols dancing"
  },
  {
    id: 22,
    title: "Вдохновенное пение",
    prompt: "inspirational close-up of woman in white niqab in musical trance, quantum runes responding to her spiritual energy, Matrix digital effects, mint green and tiffany blue atmosphere, floating quantum pantheon symbols"
  },
  {
    id: 23,
    title: "Профиль с квантовой аурой",
    prompt: "profile close-up of singer in white niqab with quantum aura, computer runes forming energy field, Matrix-style effects, mint green lighting, tiffany blue walls, holographic quantum symbols surrounding"
  },
  {
    id: 24,
    title: "Высокая нота",
    prompt: "extreme close-up capturing high note moment, white niqab, quantum computer runes exploding with vocal energy, Matrix effects intensifying, mint green and tiffany blue scheme, holographic quantum god symbols resonating"
  },
  {
    id: 25,
    title: "Мягкое пение",
    prompt: "soft close-up of gentle singing moment, white niqab, quantum runes floating peacefully, Matrix effects subtle, mint green ambient glow, tiffany blue background, holographic quantum pantheon symbols calm"
  },
  {
    id: 26,
    title: "Технический угол",
    prompt: "technical close-up showing singer and quantum computer interface, white niqab, digital runes integrated with Matrix effects, mint green and tiffany blue color palette, holographic quantum symbols"
  },
  {
    id: 27,
    title: "Артистический портрет",
    prompt: "artistic close-up portrait of singer in white niqab, quantum computer runes as artistic elements, Matrix digital art style, mint green and tiffany blue renaissance, floating holographic quantum god symbols"
  },
  {
    id: 28,
    title: "Интимный момент",
    prompt: "intimate close-up of quiet singing moment, white niqab, quantum runes gently floating, Matrix effects soft, mint green intimate lighting, tiffany blue background, holographic quantum symbols peaceful"
  },
  {
    id: 29,
    title: "Энергичное исполнение",
    prompt: "dynamic close-up of energetic singing performance, white niqab, quantum computer runes swirling rapidly, Matrix effects intense, mint green and tiffany blue energy, holographic quantum pantheon active"
  },
  {
    id: 30,
    title: "Финальная нота",
    prompt: "climactic close-up of final powerful note, white niqab, quantum runes reaching maximum intensity, Matrix effects exploding, mint green and tiffany blue climax, holographic quantum god symbols celebrating"
  }
]

// Функция для генерации изображения через API
async function generateQuantumSingerFrame(prompt, referenceImageBase64, frameId) {
  try {
    console.log(`🎤 Генерирую кадр ${frameId}: ${prompt.substring(0, 60)}...`)
    
    let output;
    
    if (useBFL) {
      // Используем Black Forest Labs API напрямую
      const response = await axios.post('https://api.bfl.ml/v1/flux-kontext', {
        prompt: prompt,
        input_image: referenceImageBase64,
        width: 1280,
        height: 720,
        output_format: 'jpeg'
      }, {
        headers: {
          'Content-Type': 'application/json',
          'X-Key': process.env.BFL_API_KEY
        }
      });
      
      const result = response.data;
      
      if (result.id) {
        // Ждем завершения генерации
        let taskStatus = 'pending';
        let attempts = 0;
        const maxAttempts = 60; // 5 минут
        
        while (taskStatus === 'pending' && attempts < maxAttempts) {
          await new Promise(resolve => setTimeout(resolve, 5000)); // Ждем 5 секунд
          
          const statusResponse = await axios.get(`https://api.bfl.ml/v1/get_result?id=${result.id}`, {
            headers: {
              'X-Key': process.env.BFL_API_KEY
            }
          });
          
          const statusResult = statusResponse.data;
          taskStatus = statusResult.status;
          
          if (taskStatus === 'Ready') {
            output = statusResult.result.sample;
            break;
          }
          
          attempts++;
        }
        
        if (taskStatus !== 'Ready') {
          throw new Error('Timeout waiting for BFL generation');
        }
      }
    } else {
      // Используем Replicate API
      output = await replicate.run(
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
      );
    }
    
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


// Функция создания HTML превью
async function createHTMLPreview(frames, outputDir, referencePhotoPath) {
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🎤 Певица в Квантовом Пространстве - Крупные Планы</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: linear-gradient(135deg, #0ABAB5 0%, #ffffff 50%, #90EE90 100%);
            color: #2c3e50;
            margin: 0;
            padding: 20px;
        }
        .container {
            max-width: 1400px;
            margin: 0 auto;
        }
        .header {
            text-align: center;
            margin-bottom: 40px;
            padding: 30px;
            background: rgba(255, 255, 255, 0.9);
            border-radius: 20px;
            box-shadow: 0 10px 30px rgba(10, 186, 181, 0.3);
        }
        h1 {
            margin: 0;
            font-size: 2.8em;
            background: linear-gradient(45deg, #0ABAB5, #90EE90);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            text-shadow: none;
        }
        .subtitle {
            font-size: 1.2em;
            color: #0ABAB5;
            margin-top: 10px;
        }
        .reference-section {
            margin-bottom: 40px;
            text-align: center;
            background: rgba(255, 255, 255, 0.8);
            padding: 20px;
            border-radius: 15px;
        }
        .reference-image {
            max-width: 300px;
            border-radius: 12px;
            box-shadow: 0 8px 25px rgba(10, 186, 181, 0.4);
        }
        .frames-grid {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(400px, 1fr));
            gap: 25px;
        }
        .frame-card {
            background: rgba(255, 255, 255, 0.95);
            border-radius: 15px;
            overflow: hidden;
            box-shadow: 0 8px 25px rgba(10, 186, 181, 0.2);
            transition: transform 0.3s ease, box-shadow 0.3s ease;
        }
        .frame-card:hover {
            transform: translateY(-8px);
            box-shadow: 0 15px 40px rgba(10, 186, 181, 0.3);
        }
        .frame-image {
            width: 100%;
            height: 225px;
            object-fit: cover;
        }
        .frame-info {
            padding: 20px;
        }
        .frame-number {
            color: #0ABAB5;
            font-weight: bold;
            font-size: 1.3em;
        }
        .frame-title {
            color: #2c3e50;
            font-weight: 600;
            margin-top: 8px;
        }
        .prompt {
            margin-top: 12px;
            padding: 12px;
            background: linear-gradient(135deg, #f8f9fa, #e9ecef);
            border-radius: 8px;
            font-size: 0.85em;
            color: #495057;
            font-family: monospace;
            border-left: 4px solid #0ABAB5;
        }
        .stats {
            text-align: center;
            margin-top: 40px;
            padding: 20px;
            background: rgba(255, 255, 255, 0.9);
            border-radius: 15px;
        }
        .quantum-effect {
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            pointer-events: none;
            z-index: -1;
            background: radial-gradient(circle at 20% 30%, rgba(10, 186, 181, 0.1) 0%, transparent 50%),
                        radial-gradient(circle at 80% 70%, rgba(144, 238, 144, 0.1) 0%, transparent 50%);
        }
    </style>
</head>
<body>
    <div class="quantum-effect"></div>
    <div class="container">
        <div class="header">
            <h1>🎤 Певица в Квантовом Пространстве</h1>
            <p class="subtitle">Крупные планы • Белая паранджа • Квантовые руны • Matrix эффекты</p>
            <p>Сгенерировано: ${new Date().toLocaleString('ru-RU')}</p>
        </div>
        
        <div class="reference-section">
            <h2>📸 Референсная фотография</h2>
            <img src="${path.basename(referencePhotoPath)}" alt="Референс" class="reference-image">
        </div>
        
        <div class="frames-grid">
            ${frames.map(frame => `
                <div class="frame-card">
                    <img src="${frame.filename}" alt="${frame.title}" class="frame-image">
                    <div class="frame-info">
                        <div class="frame-number">Кадр ${frame.id}</div>
                        <div class="frame-title">${frame.title}</div>
                        <div class="prompt">${frame.prompt}</div>
                    </div>
                </div>
            `).join('')}
        </div>
        
        <div class="stats">
            <h3>📊 Статистика генерации</h3>
            <p><strong>Всего кадров:</strong> ${frames.length}</p>
            <p><strong>Успешно сгенерировано:</strong> ${frames.filter(f => f.success).length}</p>
            <p><strong>Стиль:</strong> Квантовая мистика × Matrix × Tiffany Blue</p>
            <p><strong>Формат:</strong> 1280×720 (16:9)</p>
        </div>
    </div>
</body>
</html>`

  await fs.writeFile(path.join(outputDir, 'quantum_singer_preview.html'), html)
}

// Основная функция генерации всех кадров
async function generateQuantumSingerFrames() {
  console.log('🎤 Начинаем генерацию 30 крупных планов певицы в квантовом пространстве...\n')
  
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
  const outputDir = path.join(process.cwd(), 'output', 'quantum-singer-closeups', `frames_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`📁 Создана директория: ${outputDir}\n`)
  
  // Генерируем каждый кадр
  const results = []
  let successCount = 0
  
  for (let i = 0; i < singerQuantumPrompts.length; i++) {
    const promptData = singerQuantumPrompts[i]
    console.log(`🎤 [${i + 1}/30] ${promptData.title}`)
    
    try {
      const result = await generateQuantumSingerFrame(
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
          filename: fileName,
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
  await createHTMLPreview(results, outputDir, referencePhotoPath)
  
  // Выводим итоги
  console.log(`\n🎉 ГЕНЕРАЦИЯ ЗАВЕРШЕНА!`)
  console.log(`📊 Успешно: ${successCount}/${singerQuantumPrompts.length} кадров`)
  console.log(`📁 Результаты: ${outputDir}`)
  console.log(`🌐 HTML презентация: ${path.join(outputDir, 'quantum_singer_preview.html')}`)
  
  return results
}

// Запуск, если файл запущен напрямую
if (require.main === module) {
  generateQuantumSingerFrames()
}

module.exports = { generateQuantumSingerFrames }
