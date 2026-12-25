#!/usr/bin/env node

import fs from 'fs/promises'
import path from 'path'
import { fileURLToPath } from 'url'
import Replicate from 'replicate'
import dotenv from 'dotenv'
import fetch from 'node-fetch'

// Загружаем переменные окружения
dotenv.config()

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Инициализация Replicate
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
})

// Функция извлечения кадров из сценария
function extractFramesFromScenario(scenario) {
  const frames = []
  
  // Новый формат с ПРОМТ
  const newFormatRegex = /\d+\.\s*\*\*Кадр\s+\d+:[^\n]*\*\*[^\n]*\nПРОМТ:\s*"([^"]+)"/g
  let match
  let frameNumber = 1
  
  while ((match = newFormatRegex.exec(scenario)) !== null) {
    const prompt = match[1].trim()
    frames.push({
      number: frameNumber,
      timecode: '00:00-00:00',
      description: prompt,
      prompt: prompt,
      referenceContext: ''
    })
    frameNumber++
  }
  
  // Если новый формат не найден, пробуем старый
  if (frames.length === 0) {
    const oldFormatRegex = /(\d+)\.\s*\*\*Кадр\s+(\d+):\*\*\s*(.+?)(?=\n|$)/g
    while ((match = oldFormatRegex.exec(scenario)) !== null) {
      const frameNumber = parseInt(match[2])
      const description = match[3].trim()
      
      // Извлекаем временной код если есть
      const timecodeMatch = scenario.substring(0, match.index).match(/\[(\d{2}:\d{2}-\d{2}:\d{2})\]/g)
      const timecode = timecodeMatch ? timecodeMatch[timecodeMatch.length - 1] : '[00:00-00:00]'
      
      frames.push({
        number: frameNumber,
        timecode: timecode.replace(/[\[\]]/g, ''),
        description,
        prompt: '',
        referenceContext: ''
      })
    }
  }
  
  return frames
}

// Функция создания промптов для Burning Man с Cybertruck
function createBurningManPrompts(frames, referenceImagePath) {
  const baseStyle = 'Burning Man festival at night, Black Rock Desert, Tiffany blue color palette (#0ABAB5), professional cinematography'
  const cybertruckStyle = 'single Tesla Cybertruck as backdrop, covered in glowing Tiffany blue ancient runes, creating ethereal background light'
  const microphone = 'classic vintage silver microphone, catching reflections of Tiffany blue light'
  
  return frames.map(frame => {
    let shotType = ''
    let lighting = 'Tiffany blue neon lighting, desert dust particles catching light'
    let framing = ''
    
    const desc = frame.description.toLowerCase()
    
    // Определяем тип кадра и композицию
    if (desc.includes('промт:')) {
      // Используем готовый промпт из описания
      const promptMatch = desc.match(/промт:\s*"([^"]+)"/)
      if (promptMatch) {
        return {
          ...frame,
          prompt: `${baseStyle}, ${promptMatch[1]}`,
          referenceContext: 'Maintain exact same person identity and features'
        }
      }
    }
    
    // Определяем ракурс и крупность плана
    if (desc.includes('крупный план') || desc.includes('close-up')) {
      shotType = 'extreme close-up portrait'
      framing = 'intimate framing, shallow depth of field, focus on emotional expression'
      lighting += ', soft rim light from Cybertruck runes'
    } else if (desc.includes('глаза') || desc.includes('eyes')) {
      shotType = 'extreme close-up of eyes'
      framing = 'focus on reflections in eyes, capturing Cybertruck runes'
      lighting += ', dramatic catchlights from runes'
    } else if (desc.includes('профиль') || desc.includes('profile')) {
      shotType = 'profile shot'
      framing = 'perfect side view, dramatic silhouette against Cybertruck'
      lighting += ', edge lighting from runes'
    } else if (desc.includes('3/4')) {
      shotType = 'three-quarter angle portrait'
      framing = 'classic portrait angle, showing depth and dimension'
      lighting += ', balanced face lighting'
    } else {
      shotType = 'medium close-up'
      framing = 'showing singer and microphone, Cybertruck in background'
      lighting += ', atmospheric desert lighting'
    }
    
    const performanceElements = 'emotional singing performance, authentic expression, live performance energy'
    const environment = 'night desert atmosphere, playa dust in air, Burning Man festival environment'
    
    const detailedPrompt = `${shotType}, ${performanceElements}, ${microphone}, ${cybertruckStyle}, ${lighting}, ${framing}, ${environment}`
    
    return {
      ...frame,
      prompt: `${baseStyle}, ${detailedPrompt}`,
      referenceContext: 'Maintain exact same person identity and features, consistent scene setup'
    }
  })
}

// Функция создания промптов для Tiffany музыкального клипа
function createTiffanyMusicVideoPrompts(frames, referenceImagePath) {
  const baseStyle = 'Tiffany blue color palette (#0ABAB5), mint green aesthetic, music video style'
  const baseLocation = 'minimalist music studio with Tiffany blue lighting, white walls, silver accents'
  
  return frames.map(frame => {
    const baseContext = `professional music video cinematography, same person as reference, ${baseStyle}, ${baseLocation}`
    
    // Определяем элементы сцены
    let musicElements = ''
    let lightingMood = 'mint colored stage lighting, Tiffany blue glow'
    
    const desc = frame.description.toLowerCase()
    
    // Добавляем музыкальные элементы
    if (desc.includes('микрофон')) {
      musicElements = ', vintage microphone with Tiffany blue details'
    } else if (desc.includes('синтезатор')) {
      musicElements = ', synthesizer keyboard with mint LED lights'
    } else if (desc.includes('драм-пад')) {
      musicElements = ', drum pad with Tiffany blue backlight'
    } else if (desc.includes('роял')) {
      musicElements = ', mint colored piano'
    }
    
    // Определяем динамику по номеру кадра
    let cameraWork = ''
    if (frame.number <= 4) {
      cameraWork = 'slow dramatic reveal, music video opening shot'
    } else if (frame.number <= 9) {
      cameraWork = 'dynamic camera movement, beat-synced cuts'
    } else if (frame.number <= 16) {
      cameraWork = 'smooth tracking shots, performance angles'
    } else {
      cameraWork = 'cinematic wide shots, dramatic lighting'
    }
    
    const action = frame.description
    const detailedPrompt = `${action}${musicElements}, ${lightingMood}, ${cameraWork}`
    
    return {
      ...frame,
      prompt: `${baseContext}, ${detailedPrompt}`,
      referenceContext: 'Same person, maintain Tiffany blue color theme throughout'
    }
  })
}

// Функция создания сюжетных промптов для клипа
function createStoryPrompts(frames, referenceImagePath) {
  const baseLocation = 'modern minimalist apartment with panoramic windows, consistent interior, same room'
  
  return frames.map(frame => {
    const baseContext = `professional cinematography, same person as reference, ${baseLocation}`
    
    // Определяем действие и настроение по описанию
    let action = frame.description
    let mood = ''
    let cameraWork = ''
    
    // Определяем ракурс и настроение по номеру кадра
    if (frame.number <= 3) {
      mood = 'sleepy, peaceful morning'
      cameraWork = 'medium shot'
    } else if (frame.number <= 9) {
      mood = 'awakening, contemplative'
      cameraWork = 'wide shot showing room'
    } else if (frame.number <= 15) {
      mood = 'focused, entering trance'
      cameraWork = 'dynamic camera movement'
    } else if (frame.number <= 21) {
      mood = 'mystical, transformative'
      cameraWork = 'rotating camera, dramatic angles'
    } else if (frame.number <= 27) {
      mood = 'transcendent, ethereal'
      cameraWork = 'low angle hero shot'
    } else {
      mood = 'peaceful, satisfied'
      cameraWork = 'stable wide shot'
    }
    
    const detailedPrompt = `${action}, ${mood}, ${cameraWork}`
    
    return {
      ...frame,
      prompt: `${baseContext}, ${detailedPrompt}`,
      referenceContext: 'Same person identity, same apartment throughout'
    }
  })
}

// Функция создания промптов для кадров с фокусом на углы камеры
function createPromptsForFrames(frames, referenceImagePath) {
  return frames.map(frame => {
    // Базовый контекст для консистентности без упоминания освещения
    const baseContext = 'professional photography, same person as reference, consistent appearance, neutral background'
    
    // Извлекаем информацию об угле камеры из описания
    let cameraAngle = ''
    const description = frame.description.toLowerCase()
    
    if (description.includes('front view') || description.includes('фронтальный')) {
      cameraAngle = 'direct frontal view, looking straight at camera, centered composition'
    } else if (description.includes('left profile') || description.includes('профиль левый')) {
      cameraAngle = 'perfect left profile view, 90 degrees from front, side view'
    } else if (description.includes('right profile') || description.includes('профиль правый')) {
      cameraAngle = 'perfect right profile view, 90 degrees from front, side view'
    } else if (description.includes('3/4 left') || description.includes('три четверти слева')) {
      cameraAngle = 'three-quarter view left, 45 degree angle, partial profile'
    } else if (description.includes('3/4 right') || description.includes('три четверти справа')) {
      cameraAngle = 'three-quarter view right, 45 degree angle, partial profile'
    } else if (description.includes('high angle') || description.includes('вид сверху')) {
      cameraAngle = 'high angle shot, camera looking down, bird eye perspective'
    } else if (description.includes('low angle') || description.includes('вид снизу')) {
      cameraAngle = 'low angle shot, camera looking up, hero angle'
    } else if (description.includes('back view') || description.includes('вид сзади')) {
      cameraAngle = 'back view, shot from behind, rear angle'
    } else if (description.includes('extreme close-up') || description.includes('крупный план')) {
      cameraAngle = 'extreme close-up of face, fill frame with face, detailed features'
    }
    
    // Создаем промпт без упоминания освещения
    const detailedPrompt = `${cameraAngle}, studio portrait, consistent lighting`
    
    return {
      ...frame,
      prompt: `${baseContext}, ${detailedPrompt}`,
      referenceContext: 'Maintain exact same person identity and features from reference'
    }
  })
}

// Функция загрузки изображения по URL
async function downloadImage(url, outputPath) {
  const response = await fetch(url)
  const buffer = await response.buffer()
  await fs.writeFile(outputPath, buffer)
}

// Функция генерации изображения через Replicate с FLUX Kontext
async function generateImage(prompt, referenceImagePath, outputPath) {
  try {
    console.log(`🎨 Генерация кадра: ${path.basename(outputPath)}...`)
    
    // Читаем референсное изображение
    const referenceImage = await fs.readFile(referenceImagePath)
    const base64Image = `data:image/jpeg;base64,${referenceImage.toString('base64')}`
    
    // Используем FLUX Kontext Pro для консистентной генерации
    const modelKey = 'black-forest-labs/flux-kontext-pro'
    
    // Специальный промпт для сохранения консистентности персонажа
    const kontextPrompt = `${prompt}, consistent with reference person, same facial features, same person identity`
    
    const output = await replicate.run(
      modelKey,
      {
        input: {
          prompt: kontextPrompt,
          input_image: base64Image,
          width: 1280,
          height: 720,
          aspect_ratio: '16:9'
        }
      }
    )
    
    // Обработка различных форматов ответа от API
    let imageUrl = null
    if (typeof output === 'string') {
      imageUrl = output
    } else if (Array.isArray(output) && output.length > 0) {
      imageUrl = output[0]
    } else if (output && typeof output === 'object' && output.output) {
      imageUrl = Array.isArray(output.output) ? output.output[0] : output.output
    }
    
    console.log('API Response:', JSON.stringify(output, null, 2))
    
    if (imageUrl && imageUrl.startsWith('http')) {
      await downloadImage(imageUrl, outputPath)
      console.log(`✅ Кадр сохранен: ${outputPath}`)
      return imageUrl
    }
    
    throw new Error('Не удалось получить изображение от API')
  } catch (error) {
    console.error(`❌ Ошибка генерации кадра ${path.basename(outputPath)}:`, error.message)
    throw error
  }
}

// Функция создания HTML раскадровки
async function createHTMLStoryboard(result) {
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>AI Раскадровка - Молитва Этики ИИ</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: #0a0a0a;
            color: #ffffff;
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
            padding: 20px;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            border-radius: 12px;
        }
        h1 {
            margin: 0;
            font-size: 2.5em;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.3);
        }
        .reference-section {
            margin-bottom: 40px;
            text-align: center;
        }
        .reference-image {
            max-width: 300px;
            border-radius: 8px;
            box-shadow: 0 4px 8px rgba(0,0,0,0.3);
        }
        .frames-grid {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(400px, 1fr));
            gap: 30px;
        }
        .frame-card {
            background: #1a1a1a;
            border-radius: 12px;
            overflow: hidden;
            box-shadow: 0 4px 12px rgba(0,0,0,0.5);
            transition: transform 0.3s ease;
        }
        .frame-card:hover {
            transform: translateY(-5px);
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
            color: #667eea;
            font-weight: bold;
            font-size: 1.2em;
        }
        .timecode {
            color: #888;
            font-size: 0.9em;
            margin-left: 10px;
        }
        .description {
            margin-top: 10px;
            line-height: 1.6;
        }
        .prompt {
            margin-top: 15px;
            padding: 10px;
            background: #0a0a0a;
            border-radius: 6px;
            font-size: 0.85em;
            color: #999;
            font-family: monospace;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🎬 AI Раскадровка: Молитва Этики ИИ</h1>
            <p>Сгенерировано с использованием технологии FLUX и референсной фотографии</p>
        </div>
        
        <div class="reference-section">
            <h2>📸 Референсная фотография</h2>
            <img src="${path.basename(result.referenceImagePath)}" alt="Референс" class="reference-image">
        </div>
        
        <div class="frames-grid">
            ${result.frames.map(frame => `
                <div class="frame-card">
                    <img src="${path.basename(frame.outputPath || '')}" alt="Кадр ${frame.number}" class="frame-image">
                    <div class="frame-info">
                        <div>
                            <span class="frame-number">Кадр ${frame.number}</span>
                            <span class="timecode">${frame.timecode}</span>
                        </div>
                        <div class="description">${frame.description}</div>
                        <div class="prompt">Промпт: ${frame.prompt}</div>
                    </div>
                </div>
            `).join('')}
        </div>
    </div>
</body>
</html>`
  
  await fs.writeFile(result.htmlPath, html)
  console.log(`\n📄 HTML раскадровка создана: ${result.htmlPath}`)
}

// Основная функция генерации раскадровки
export async function generateStoryboardFromPhoto(photoPath, scenario, options = {}) {
  try {
    // Проверяем существование фото
    try {
      await fs.access(photoPath)
    } catch {
      throw new Error('Фото не найдено: ' + photoPath)
    }
    
    // Если передана ошибка для тестирования
    if (options.mockError) {
      throw new Error('Ошибка генерации изображений: ' + options.mockError.message)
    }
    
    // Извлекаем кадры из сценария
    const frames = extractFramesFromScenario(scenario)
    console.log(`📋 Найдено кадров в сценарии: ${frames.length}`)
    
    // Определяем тип сценария и создаем соответствующие промпты
    const isStoryMode = scenario.includes('Digital Prayer') || frames.length > 20
    let framesWithPrompts
    if (scenario.includes('Burning Man')) {
      console.log('🎥 Режим: Burning Man x Cybertruck')
      framesWithPrompts = createBurningManPrompts(frames, photoPath)
    } else if (scenario.includes('Tiffany')) {
      console.log('🎥 Режим: Музыкальный клип Tiffany')
      framesWithPrompts = createTiffanyMusicVideoPrompts(frames, photoPath)
    } else if (isStoryMode) {
      framesWithPrompts = createStoryPrompts(frames, photoPath)
    } else {
      framesWithPrompts = createPromptsForFrames(frames, photoPath)
    }
    
    if (isStoryMode) {
      console.log('🎬 Режим: Сюжетная раскадровка')
    }
    
    // Создаем директорию для результатов
    const timestamp = new Date().toISOString().replace(/[:.-]/g, '_')
    const baseOutputDir = isStoryMode ? 'storyboard-full-clip' : 'output'
    const outputDir = path.join(process.cwd(), baseOutputDir, `storyboard_${timestamp}`)
    await fs.mkdir(outputDir, { recursive: true })
    
    // Копируем референсное фото
    const referenceOutputPath = path.join(outputDir, path.basename(photoPath))
    await fs.copyFile(photoPath, referenceOutputPath)
    
    // Генерируем изображения для каждого кадра
    const generatedFrames = []
    for (const frame of framesWithPrompts) {
      const outputPath = path.join(outputDir, `frame_${String(frame.number).padStart(2, '0')}.jpg`)
      
      try {
        if (process.env.MOCK_GENERATION === 'true') {
          // Для тестирования без реальной генерации
          await fs.writeFile(outputPath, 'mock image data')
          frame.generatedUrl = 'mock-url'
        } else {
          const url = await generateImage(frame.prompt, photoPath, outputPath)
          frame.generatedUrl = url
        }
        
        frame.outputPath = outputPath
        generatedFrames.push(frame)
      } catch (error) {
        console.error(`Ошибка генерации кадра ${frame.number}:`, error)
        // Продолжаем с остальными кадрами
      }
    }
    
    // Создаем результат
    const result = {
      referenceImagePath: photoPath,
      frames: generatedFrames,
      outputDirectory: outputDir,
      htmlPath: path.join(outputDir, 'storyboard.html')
    }
    
    // Создаем HTML раскадровку
    await createHTMLStoryboard(result)
    
    return result
    
  } catch (error) {
    console.error('❌ Ошибка:', error.message)
    throw error
  }
}

// CLI интерфейс
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const photoPath = process.argv[2]
  const scenarioPath = process.argv[3]
  
  if (!photoPath || !scenarioPath) {
    console.log(`
🎬 Генератор раскадровки из одной фотографии

Использование:
  node scripts/storyboard-generator.js <путь_к_фото> <путь_к_сценарию>

Пример:
  node scripts/storyboard-generator.js /Users/playra/bible_vibecoder/assets/ai-stars/playom.jpg scenario.md

Переменные окружения:
  REPLICATE_API_TOKEN - токен для Replicate API
  MOCK_GENERATION=true - для тестирования без реальной генерации
`)
    process.exit(1)
  }
  
  // Читаем сценарий
  fs.readFile(scenarioPath, 'utf-8')
    .then(scenario => generateStoryboardFromPhoto(photoPath, scenario))
    .then(result => {
      console.log('\n✅ Раскадровка успешно создана!')
      console.log(`📁 Директория: ${result.outputDirectory}`)
      console.log(`🖼️  Сгенерировано кадров: ${result.frames.length}`)
      console.log(`📄 HTML файл: ${result.htmlPath}`)
      console.log('\nОткройте HTML файл в браузере для просмотра раскадровки.')
    })
    .catch(error => {
      console.error('\n❌ Ошибка генерации:', error.message)
      process.exit(1)
    })
}
