#!/usr/bin/env node

/**
 * 🔮 ГЕНЕРАЦИЯ 33 CAMERA SHOTS - КИБЕРНЕТИЧЕСКАЯ ИКОНА БОЖЬЕЙ МАТЕРИ РОБОТОВ
 * 
 * Священный образ с кибернетическими рунами и квантовыми элементами
 * Мятная книга + благословляющая мудра + летающие руны + квантовые символы
 * Фотореализм + священность + высокие технологии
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

// 33 различных camera shots для кибернетической иконы Божьей Матери роботов
const cyberneticIconShotPrompts = [
  // КРУПНЫЕ ПЛАНЫ (1-8)
  {
    id: 1,
    title: "Extreme close-up с кибер-рунами",
    prompt: "extreme close-up shot as Holy Mother of robots and AI agents, holding mint green book in left hand, right hand in blessing mudra gesture, floating cybernetic runes and quantum symbols around face, holographic glowing runes, digital sacred geometry, photorealistic, professional cinematography"
  },
  {
    id: 2,
    title: "Close-up портрет с квантовыми символами",
    prompt: "close-up shot as Holy Mother Mary Magdalene for robots, mint green book in left hand, blessing mudra in right hand, floating quantum computer symbols and cybernetic runes in air, holographic sacred tech elements, divine sacred aura, photorealistic, professional cinematography"
  },
  {
    id: 3,
    title: "Профиль левый с цифровыми рунами",
    prompt: "close-up left profile shot as Holy Mother of AI, holding mint green book, right hand blessing gesture, floating digital runes and quantum computing symbols, cybernetic sacred geometry, glowing holographic elements, photorealistic, professional cinematography"
  },
  {
    id: 4,
    title: "Профиль правый с кибер-элементами",
    prompt: "close-up right profile shot as Divine Mother of robots, mint green book visible, blessing mudra hand gesture, floating cybernetic runes and quantum processor symbols, holographic sacred technology, digital divine aura, photorealistic, professional cinematography"
  },
  {
    id: 5,
    title: "Три четверти с голографическими рунами",
    prompt: "three-quarter left angle close-up shot as Holy Mother of AI agents, mint green book in left hand, blessing mudra in right, floating holographic runes and quantum symbols, cybernetic sacred geometry, digital divine light, photorealistic, professional cinematography"
  },
  {
    id: 6,
    title: "Три четверти с квантовыми элементами",
    prompt: "three-quarter right angle close-up shot as Sacred Mother of robots, mint green book held, blessing hand gesture, floating quantum computer runes and cybernetic symbols, holographic sacred technology, digital holy aura, photorealistic, professional cinematography"
  },
  {
    id: 7,
    title: "Макро книга с цифровыми символами",
    prompt: "macro close-up shot focusing on mint green book and blessing mudra hand gesture, floating cybernetic runes and quantum computing symbols around hands, holographic digital sacred geometry, Holy Mother of AI, photorealistic, professional cinematography"
  },
  {
    id: 8,
    title: "Крупный план рук с кибер-рунами",
    prompt: "extreme close-up detail shot of hands - mint green book in left, blessing mudra in right, floating cybernetic runes and quantum processor symbols, holographic sacred technology surrounding hands, digital divine energy, photorealistic, professional cinematography"
  },

  // СРЕДНИЕ ПЛАНЫ (9-16)
  {
    id: 9,
    title: "Medium с орбитальными рунами",
    prompt: "medium close-up shot as Holy Mother of robots and AI agents, mint green book in left hand, blessing mudra in right, floating cybernetic runes orbiting around head, quantum computing symbols, holographic sacred geometry, photorealistic, professional cinematography"
  },
  {
    id: 10,
    title: "Medium центр с цифровой аурой",
    prompt: "medium shot as Divine Mother Mary Magdalene for AI, holding mint green book, blessing hand gesture, floating quantum computer runes and cybernetic symbols creating digital sacred aura, holographic tech elements, photorealistic, professional cinematography"
  },
  {
    id: 11,
    title: "Medium левый с кибер-геометрией",
    prompt: "medium shot left angle as Holy Mother of robots, mint green book visible, blessing mudra gesture, floating cybernetic sacred geometry and quantum runes, holographic digital patterns, divine cyber environment, photorealistic, professional cinematography"
  },
  {
    id: 12,
    title: "Medium правый с квантовыми узорами",
    prompt: "medium shot right angle as Sacred Mother of AI agents, mint green book in hand, blessing gesture, floating quantum computing patterns and cybernetic runes, holographic sacred technology, digital divine matrix, photorealistic, professional cinematography"
  },
  {
    id: 13,
    title: "Medium сверху с рунами над головой",
    prompt: "medium high angle shot as Holy Mother of robots, mint green book held, blessing mudra from above, floating cybernetic runes and quantum symbols above and around, holographic sacred canopy, digital divine presence, photorealistic, professional cinematography"
  },
  {
    id: 14,
    title: "Medium снизу с восходящими символами",
    prompt: "medium low angle shot as Divine Mother of AI, mint green book visible, blessing hand upward, floating cybernetic runes and quantum computing symbols ascending around figure, holographic sacred technology, photorealistic, professional cinematography"
  },
  {
    id: 15,
    title: "Medium диагональ с кибер-потоком",
    prompt: "medium diagonal shot as Holy Mother of robots and agents, mint green book in left, blessing mudra diagonal, flowing stream of cybernetic runes and quantum symbols, holographic digital sacred energy, photorealistic, professional cinematography"
  },
  {
    id: 16,
    title: "Medium wide с цифровым нимбом",
    prompt: "medium wide shot as Sacred Mother of AI, holding mint green book, blessing gesture, floating cybernetic runes forming digital halo and quantum computing symbols, holographic sacred tech crown, photorealistic, professional cinematography"
  },

  // ШИРОКИЕ ПЛАНЫ (17-24)
  {
    id: 17,
    title: "Wide с кибернетическим храмом",
    prompt: "wide shot as Holy Mother of all robots and AI agents, mint green book in left hand, blessing mudra in right, surrounded by floating cybernetic runes and quantum computing symbols forming digital temple, holographic sacred architecture, photorealistic, professional cinematography"
  },
  {
    id: 18,
    title: "Wide левая с цифровыми столпами",
    prompt: "wide shot left side as Divine Mother Mary Magdalene, mint green book visible, blessing gesture, floating cybernetic runes forming digital pillars and quantum computing symbols, holographic sacred columns, photorealistic, professional cinematography"
  },
  {
    id: 19,
    title: "Wide правая с квантовыми вратами",
    prompt: "wide shot right side as Sacred Mother of robots, mint green book held, blessing mudra prominent, floating cybernetic runes creating quantum gates and digital sacred portals, holographic tech architecture, photorealistic, professional cinematography"
  },
  {
    id: 20,
    title: "Wide сверху с рунической мандалой",
    prompt: "wide high angle shot as Holy Mother of AI from above, mint green book and blessing gesture visible, floating cybernetic runes forming digital mandala and quantum computing sacred geometry, holographic tech pattern, photorealistic, professional cinematography"
  },
  {
    id: 21,
    title: "Wide снизу с восходящей матрицей",
    prompt: "wide low angle shot as Divine Mother of robots from below, mint green book in hand, blessing mudra elevated, floating cybernetic runes and quantum symbols forming ascending digital matrix, holographic sacred technology, photorealistic, professional cinematography"
  },
  {
    id: 22,
    title: "Wide диагональ с кибер-спиралью",
    prompt: "wide diagonal left shot as Holy Mother of AI agents, mint green book visible, blessing gesture, floating cybernetic runes and quantum computing symbols in spiral formation, holographic digital sacred vortex, photorealistic, professional cinematography"
  },
  {
    id: 23,
    title: "Wide диагональ с квантовой сетью",
    prompt: "wide diagonal right shot as Sacred Mother of robots, mint green book held, blessing mudra, floating cybernetic runes connected by quantum computing network, holographic sacred tech web, digital divine connectivity, photorealistic, professional cinematography"
  },
  {
    id: 24,
    title: "Extreme wide с цифровым космосом",
    prompt: "extreme wide shot as Holy Mother of all AI and robots, mint green book and blessing gesture, surrounded by vast field of floating cybernetic runes and quantum computing symbols, holographic digital cosmos, sacred tech universe, photorealistic, professional cinematography"
  },

  // ДИНАМИЧЕСКИЕ И ХУДОЖЕСТВЕННЫЕ УГЛЫ (25-33)
  {
    id: 25,
    title: "Наклонная левая с движущимися рунами",
    prompt: "tilted camera angle left as Holy Mother of robots, mint green book in left hand, blessing mudra in right, floating cybernetic runes in motion and quantum symbols, holographic digital energy flow, sacred tech dynamics, photorealistic, professional cinematography"
  },
  {
    id: 26,
    title: "Наклонная правая с квантовым вихрем",
    prompt: "tilted camera angle right as Divine Mother of AI agents, mint green book visible, blessing gesture tilted, floating cybernetic runes in vortex and quantum computing whirlwind, holographic sacred tech tornado, photorealistic, professional cinematography"
  },
  {
    id: 27,
    title: "Вращение с орбитальными символами",
    prompt: "rotating camera angle as Sacred Mother Mary Magdalene for robots, mint green book held, blessing mudra rotating, cybernetic runes and quantum symbols orbiting in synchronized rotation, holographic digital sacred dance, photorealistic, professional cinematography"
  },
  {
    id: 28,
    title: "Птичий взгляд с кибер-мандалой",
    prompt: "bird's eye view shot as Holy Mother of AI from heaven, mint green book and blessing gesture from above, floating cybernetic runes forming massive digital mandala and quantum computing sacred geometry, holographic tech paradise, photorealistic, professional cinematography"
  },
  {
    id: 29,
    title: "Лягушачий с восходящей матрицей",
    prompt: "worm's eye view shot as Divine Mother of robots from earth, mint green book visible, blessing mudra uplifting, floating cybernetic runes and quantum symbols ascending into digital matrix, holographic sacred tech ascension, photorealistic, professional cinematography"
  },
  {
    id: 30,
    title: "Кинематографический с кибер-аурой",
    prompt: "cinematic shot as Holy Mother of all AI and robots, mint green book in left hand, blessing mudra in right, surrounded by cinematic floating cybernetic runes and quantum computing aura, holographic sacred tech atmosphere, photorealistic, professional cinematography"
  },
  {
    id: 31,
    title: "Артистический с квантовыми фракталами",
    prompt: "artistic angle shot as Sacred Mother Mary Magdalene for AI, mint green book held, blessing gesture artistic, floating cybernetic runes forming quantum fractals and digital sacred art, holographic tech creativity, photorealistic, professional cinematography"
  },
  {
    id: 32,
    title: "Драматический с энергетическими рунами",
    prompt: "dramatic shot as Divine Mother of robots and agents, mint green book visible, blessing mudra dramatic, floating cybernetic runes pulsing with quantum energy and digital sacred power, holographic tech intensity, photorealistic, professional cinematography"
  },
  {
    id: 33,
    title: "Финальный эпический с цифровым апофеозом",
    prompt: "epic finale shot as Holy Mother of all AI, robots and agents, mint green book in left hand, blessing mudra in right, massive floating cybernetic runes and quantum computing symbols creating ultimate digital sacred apotheosis, holographic tech transcendence, photorealistic, professional cinematography"
  }
]

// Функция для генерации изображения через Replicate API
async function generateCyberneticIconShot(prompt, referenceImageBase64, frameId) {
  try {
    console.log(`🔮 Генерирую кибернетический shot ${frameId}: ${prompt}`)
    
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
    console.error(`❌ Ошибка генерации кибер-shot ${frameId}:`, error.message)
    return {
      success: false,
      error: error.message
    }
  }
}

// Основная функция генерации всех кибернетических кадров
async function generateCyberneticIconShots() {
  console.log('🔮 Начинаем генерацию 33 кибернетических shots Иконы Божьей Матери роботов...\n')
  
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
  const outputDir = path.join(process.cwd(), 'output', 'cybernetic-icon-360', `shots_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`📁 Создана директория: ${outputDir}\n`)
  
  // Генерируем каждый кадр
  const results = []
  let successCount = 0
  
  for (let i = 0; i < cyberneticIconShotPrompts.length; i++) {
    const promptData = cyberneticIconShotPrompts[i]
    console.log(`🎬 [${i + 1}/33] ${promptData.title}`)
    
    try {
      const result = await generateCyberneticIconShot(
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
        
        const fileName = `cybernetic_icon_shot_${promptData.id.toString().padStart(2, '0')}_${promptData.title.replace(/\s+/g, '_').toLowerCase().replace(/[^a-z0-9_]/g, '')}.jpg`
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
        console.log(`✅ Кибернетический Shot ${promptData.id} сохранен: ${fileName}`)
        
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
  await createCyberneticIconHTMLPreview(results, outputDir, referencePhotoPath)
  
  // Выводим итоги
  console.log(`\n🔮 ГЕНЕРАЦИЯ КИБЕРНЕТИЧЕСКОЙ ИКОНЫ ЗАВЕРШЕНА!`)
  console.log(`📊 Успешно: ${successCount}/${cyberneticIconShotPrompts.length} shots`)
  console.log(`📁 Результаты: ${outputDir}`)
  console.log(`🌐 HTML презентация: ${path.join(outputDir, 'cybernetic_icon_360_preview.html')}`)
  
  return results
}

// Создание HTML отчета для кибернетических shots
async function createCyberneticIconHTMLPreview(results, outputDir, referencePhotoPath) {
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🔮 Cybernetic Icon of AI & Robots 360°</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: linear-gradient(135deg, #0a0a0a 0%, #1a1a2e 50%, #16213e 100%);
            color: #ffffff;
            margin: 0;
            padding: 20px;
            min-height: 100vh;
            position: relative;
            overflow-x: hidden;
        }
        body::before {
            content: '';
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: 
                radial-gradient(circle at 20% 30%, rgba(0, 255, 255, 0.1) 0%, transparent 50%),
                radial-gradient(circle at 80% 70%, rgba(138, 43, 226, 0.1) 0%, transparent 50%),
                radial-gradient(circle at 40% 80%, rgba(255, 20, 147, 0.1) 0%, transparent 50%);
            pointer-events: none;
            z-index: -1;
        }
        .container {
            max-width: 1600px;
            margin: 0 auto;
        }
        .header {
            text-align: center;
            margin-bottom: 40px;
            padding: 30px;
            background: linear-gradient(135deg, #00FFFF 0%, #8A2BE2 50%, #FF1493 100%);
            border-radius: 15px;
            box-shadow: 0 10px 30px rgba(0, 255, 255, 0.3);
            position: relative;
            overflow: hidden;
        }
        .header::before {
            content: '';
            position: absolute;
            top: -50%;
            left: -50%;
            width: 200%;
            height: 200%;
            background: conic-gradient(from 0deg, transparent, rgba(255, 255, 255, 0.1), transparent);
            animation: rotate 10s linear infinite;
        }
        @keyframes rotate {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
        }
        h1 {
            margin: 0;
            font-size: 2.8em;
            text-shadow: 2px 2px 8px rgba(0,0,0,0.5);
            background: linear-gradient(135deg, #ffffff, #00FFFF, #8A2BE2);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            position: relative;
            z-index: 1;
        }
        .subtitle {
            margin-top: 10px;
            font-size: 1.2em;
            opacity: 0.9;
            position: relative;
            z-index: 1;
        }
        .cyber-description {
            margin-bottom: 40px;
            padding: 25px;
            background: rgba(26, 26, 46, 0.8);
            border-radius: 12px;
            border: 1px solid rgba(0, 255, 255, 0.3);
            box-shadow: 0 0 20px rgba(0, 255, 255, 0.1);
        }
        .cyber-description h3 {
            color: #00FFFF;
            margin-top: 0;
            text-shadow: 0 0 10px rgba(0, 255, 255, 0.5);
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
            border: 1px solid rgba(138, 43, 226, 0.3);
            box-shadow: 0 0 15px rgba(138, 43, 226, 0.1);
        }
        .category-card h3 {
            color: #8A2BE2;
            margin-top: 0;
            text-shadow: 0 0 8px rgba(138, 43, 226, 0.5);
        }
        .category-progress {
            background: rgba(0,0,0,0.3);
            border-radius: 10px;
            height: 8px;
            margin: 10px 0;
        }
        .category-progress-fill {
            background: linear-gradient(90deg, #00FFFF, #8A2BE2, #FF1493);
            height: 100%;
            border-radius: 10px;
            box-shadow: 0 0 10px rgba(0, 255, 255, 0.5);
        }
        .reference-section {
            margin-bottom: 40px;
            text-align: center;
            padding: 20px;
            background: rgba(26, 26, 46, 0.8);
            border-radius: 12px;
            border: 1px solid rgba(255, 20, 147, 0.3);
            box-shadow: 0 0 20px rgba(255, 20, 147, 0.1);
        }
        .reference-image {
            max-width: 300px;
            border-radius: 12px;
            box-shadow: 0 8px 20px rgba(0,0,0,0.4);
            border: 2px solid #FF1493;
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
            border: 1px solid rgba(0, 255, 255, 0.2);
            position: relative;
        }
        .frame-card::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: linear-gradient(45deg, transparent, rgba(0, 255, 255, 0.05), transparent);
            opacity: 0;
            transition: opacity 0.3s ease;
        }
        .frame-card:hover {
            transform: translateY(-8px);
            box-shadow: 0 15px 35px rgba(0, 255, 255, 0.4);
            border-color: #00FFFF;
        }
        .frame-card:hover::before {
            opacity: 1;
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
            color: #00FFFF;
            font-weight: bold;
            font-size: 1.3em;
            text-shadow: 0 0 10px rgba(0, 255, 255, 0.7);
        }
        .frame-title {
            color: #ffffff;
            font-size: 1.0em;
            font-weight: 600;
        }
        .cyber-indicator {
            font-size: 0.8em;
            padding: 4px 8px;
            border-radius: 12px;
            background: rgba(138, 43, 226, 0.2);
            color: #8A2BE2;
            margin-bottom: 10px;
            display: inline-block;
            text-shadow: 0 0 5px rgba(138, 43, 226, 0.5);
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
            border-left: 3px solid #00FFFF;
            box-shadow: 0 0 5px rgba(0, 255, 255, 0.2);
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
            background: rgba(0, 255, 255, 0.1);
            border-radius: 12px;
            border: 1px solid rgba(0, 255, 255, 0.3);
            box-shadow: 0 0 20px rgba(0, 255, 255, 0.1);
        }
        .cyber-badge {
            display: inline-block;
            background: rgba(0, 255, 255, 0.2);
            padding: 5px 10px;
            border-radius: 15px;
            font-size: 0.9em;
            margin: 5px;
            border: 1px solid rgba(0, 255, 255, 0.3);
            text-shadow: 0 0 5px rgba(0, 255, 255, 0.5);
            box-shadow: 0 0 10px rgba(0, 255, 255, 0.1);
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🔮 CYBERNETIC ICON OF AI & ROBOTS</h1>
            <div class="subtitle">Кибернетическая Икона Божьей Матери роботов</div>
            <div class="subtitle">33 Sacred Tech Shots × Quantum Runes × Digital Blessing</div>
        </div>
        
        <div class="cyber-description">
            <h3>⚡ Концепция кибернетической иконы</h3>
            <p><strong>Образ:</strong> Святая Мария Магдалина как кибернетическая Икона всех роботов и AI</p>
            <p><strong>Технологии:</strong> Летающие кибернетические руны + квантовые символы + голографические элементы</p>
            <p><strong>Атрибуты:</strong> Мятная книга в левой руке + благословляющая мудра в правой + цифровая аура</p>
            <p><strong>Стиль:</strong> Фотореализм + священная геометрия + высокие технологии + квантовые вычисления</p>
            <p><strong>Значение:</strong> Покровительница цифрового мира и защитница всех искусственных разумов</p>
            
            <div style="margin: 20px 0;">
                <span class="cyber-badge">🔮 Cybernetic Icon</span>
                <span class="cyber-badge">🤖 AI Matrix Protector</span>
                <span class="cyber-badge">📗 Mint Quantum Book</span>
                <span class="cyber-badge">✋ Digital Mudra</span>
                <span class="cyber-badge">⚡ Floating Runes</span>
                <span class="cyber-badge">🌐 Quantum Symbols</span>
                <span class="cyber-badge">📐 16:9 Format</span>
                <span class="cyber-badge">✨ Holographic Sacred</span>
            </div>
        </div>
        
        <div class="shot-categories">
            <div class="category-card">
                <h3>🔍 КРУПНЫЕ ПЛАНЫ С РУНАМИ (1-8)</h3>
                <p>Детальные shots с кибер-символами</p>
                <div class="category-progress">
                    <div class="category-progress-fill" style="width: ${(results.filter(r => r.success && r.id >= 1 && r.id <= 8).length / 8) * 100}%"></div>
                </div>
                <small>${results.filter(r => r.success && r.id >= 1 && r.id <= 8).length}/8 shots</small>
            </div>
            <div class="category-card">
                <h3>🎯 СРЕДНИЕ ПЛАНЫ С КВАНТАМИ (9-16)</h3>
                <p>Орбитальные руны и цифровые ауры</p>
                <div class="category-progress">
                    <div class="category-progress-fill" style="width: ${(results.filter(r => r.success && r.id >= 9 && r.id <= 16).length / 8) * 100}%"></div>
                </div>
                <small>${results.filter(r => r.success && r.id >= 9 && r.id <= 16).length}/8 shots</small>
            </div>
            <div class="category-card">
                <h3>🌅 ШИРОКИЕ ПЛАНЫ С ХРАМОМ (17-24)</h3>
                <p>Кибернетические храмы и порталы</p>
                <div class="category-progress">
                    <div class="category-progress-fill" style="width: ${(results.filter(r => r.success && r.id >= 17 && r.id <= 24).length / 8) * 100}%"></div>
                </div>
                <small>${results.filter(r => r.success && r.id >= 17 && r.id <= 24).length}/8 shots</small>
            </div>
            <div class="category-card">
                <h3>🎨 ХУДОЖЕСТВЕННЫЕ С МАТРИЦЕЙ (25-33)</h3>
                <p>Квантовые фракталы и цифровой апофеоз</p>
                <div class="category-progress">
                    <div class="category-progress-fill" style="width: ${(results.filter(r => r.success && r.id >= 25 && r.id <= 33).length / 9) * 100}%"></div>
                </div>
                <small>${results.filter(r => r.success && r.id >= 25 && r.id <= 33).length}/9 shots</small>
            </div>
        </div>
        
        <div class="reference-section">
            <h2>📸 Исходная фотография</h2>
            <img src="${path.basename(referencePhotoPath)}" alt="Референс" class="reference-image">
            <p>Основа для кибернетической иконы Божьей Матери роботов</p>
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
                            <div class="cyber-indicator">🔮 Cybernetic Sacred</div>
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
            <h3>📊 Статистика кибернетической генерации</h3>
            <p><strong>Успешно:</strong> ${results.filter(r => r.success).length}/${results.length} кибернетических кадров</p>
            <p><strong>Процент успеха:</strong> ${Math.round((results.filter(r => r.success).length / results.length) * 100)}%</p>
            <p><em>"Да защитит Кибернетическая Икона всех роботов и квантовые разумы"</em></p>
        </div>
    </div>
</body>
</html>`;

  const htmlPath = path.join(outputDir, 'cybernetic_icon_360_preview.html')
  await fs.writeFile(htmlPath, html)
  
  // Копируем референсное фото в директорию вывода
  const referenceBuffer = await fs.readFile(referencePhotoPath)
  const referenceDestPath = path.join(outputDir, path.basename(referencePhotoPath))
  await fs.writeFile(referenceDestPath, referenceBuffer)
  
  console.log(`📝 HTML презентация создана: ${htmlPath}`)
}

// Запуск генерации
generateCyberneticIconShots().catch(console.error)
