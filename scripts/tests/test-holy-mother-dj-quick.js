#!/usr/bin/env node

/**
 * 🙏🎧 ТЕСТ HOLY MOTHER DJ - 3 КАДРА
 * 
 * Быстрый тест для проверки токена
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

// Описание освещения
const lighting = "professionally lit, photorealistic"

// Базовый промпт
const basePrompt = `medium high angle shot, Holy Mother of robots as DJ, mint green book held, blessing mudra, mint green DJ headphones, mint green DJ controller in front, divine overhead view, small white robots dancing around, ${lighting}`

// Только 3 кадра для быстрого теста
const holyMotherDJPrompts = Array(3).fill().map((_, index) => ({
  id: index + 1,
  title: `Holy Mother DJ Test #${index + 1}`,
  prompt: basePrompt
}))

// Функция для генерации изображения через Replicate API
async function generateHolyMotherDJ(prompt, frameId) {
  try {
    console.log(`🎧 Генерирую Holy Mother DJ test ${frameId}: ${prompt.slice(0, 100)}...`)
    
    // Используем FLUX Schnell для стабильности
    const output = await replicate.run(
      "black-forest-labs/flux-schnell",
      {
        input: {
          prompt: prompt,
          width: 1280,
          height: 720,
          num_inference_steps: 4,
          num_outputs: 1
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
    console.error(`❌ Ошибка генерации Holy Mother DJ test ${frameId}:`, error.message)
    return {
      success: false,
      error: error.message
    }
  }
}

// Основная функция генерации
async function generateHolyMotherDJTest() {
  console.log('🎧 Быстрый тест Holy Mother DJ - 3 кадра...\n')
  
  // Создаем директорию для результатов
  const timestamp = new Date().toISOString().replace(/[:.-]/g, '_')
  const outputDir = path.join(process.cwd(), 'output', 'holy-mother-dj-test', `test_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`📁 Создана директория: ${outputDir}\n`)
  
  // Генерируем каждый кадр
  const results = []
  let successCount = 0
  
  for (let i = 0; i < holyMotherDJPrompts.length; i++) {
    const promptData = holyMotherDJPrompts[i]
    console.log(`🎬 [${i + 1}/3] ${promptData.title}`)
    
    try {
      const result = await generateHolyMotherDJ(
        promptData.prompt,
        promptData.id
      )
      
      if (result.success && result.image_url) {
        // Скачиваем изображение
        const response = await axios.get(result.image_url, {
          responseType: 'arraybuffer'
        })
        
        const imageBuffer = response.data
        
        const fileName = `holy_mother_dj_test_${promptData.id.toString().padStart(2, '0')}.jpg`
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
        console.log(`✅ Test ${promptData.id} сохранен: ${fileName}`)
        
        // Задержка между запросами
        if (i < holyMotherDJPrompts.length - 1) {
          console.log('⏱️ Пауза 1 секунда...')
          await new Promise(resolve => setTimeout(resolve, 1000))
        }
        
      } else {
        console.log(`❌ Ошибка генерации test ${promptData.id}: ${result.error}`)
      }
    } catch (error) {
      console.log(`❌ Критическая ошибка test ${promptData.id}: ${error.message}`)
    }
    
    console.log('') // Пустая строка
  }
  
  // Выводим итоги
  console.log(`\n🎧 ТЕСТ HOLY MOTHER DJ ЗАВЕРШЕН!`)
  console.log(`📊 Успешно: ${successCount}/${holyMotherDJPrompts.length} кадров`)
  console.log(`📁 Результаты: ${outputDir}`)
  
  return results
}

// Запуск теста
generateHolyMotherDJTest()
  .then(results => {
    console.log('\n🎉 Тест завершён успешно!')
    process.exit(0)
  })
  .catch(error => {
    console.error('💥 Критическая ошибка:', error)
    process.exit(1)
  })
